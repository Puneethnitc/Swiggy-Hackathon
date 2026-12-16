/**
 * Server-only Swiggy MCP OAuth 2.1 + PKCE helpers.
 *
 * Tokens and the in-flight PKCE verifier are stored in AES-GCM encrypted,
 * HTTP-only cookies. `SWIGGY_TOKEN_ENCRYPTION_KEY` must be set (server-only)
 * before the OAuth flow can persist anything.
 */

import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
import { cookies } from "next/headers";
import { getMcpConfig } from "@/shared/config/env";
import { McpError } from "@/shared/mcp/errors";

export const SWIGGY_TOKEN_COOKIE = "swiggy_tokens";
export const SWIGGY_OAUTH_STATE_COOKIE = "swiggy_oauth_state";
const STATE_MAX_AGE_SECONDS = 60 * 10;

export interface OAuthTokens {
  accessToken: string;
  refreshToken?: string;
  tokenType?: string;
  scope?: string;
  expiresAt?: string;
}

export interface OAuthState {
  state: string;
  verifier: string;
  createdAt: string;
}

function encryptionKey(): Buffer {
  const raw = getMcpConfig().tokenEncryptionKey;
  if (!raw) {
    throw new McpError(
      "AUTH_REQUIRED",
      "SWIGGY_TOKEN_ENCRYPTION_KEY is required to persist Swiggy tokens.",
    );
  }
  return createHash("sha256").update(raw).digest();
}

export function encryptSecret(plainText: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const ciphertext = Buffer.concat([
    cipher.update(plainText, "utf8"),
    cipher.final(),
  ]);
  return Buffer.concat([iv, cipher.getAuthTag(), ciphertext]).toString(
    "base64url",
  );
}

const TOKEN_COOKIE_MAX_AGE_SECONDS = 60 * 60 * 24 * 5;

/** Encrypted cookie value for a token payload, for setting on a Response. */
export function encodeTokens(tokens: OAuthTokens): string {
  return encryptSecret(JSON.stringify(tokens));
}

/** Encrypted cookie value for the PKCE state, for setting on a Response. */
export function encodeOAuthState(state: OAuthState): string {
  return encryptSecret(JSON.stringify(state));
}

/** Cookie options for the token cookie (shared by cookie() and Response). */
export function tokenCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: TOKEN_COOKIE_MAX_AGE_SECONDS,
  };
}

/** Cookie options for the short-lived PKCE state cookie. */
export function oauthStateCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: STATE_MAX_AGE_SECONDS,
  };
}

export function decryptSecret(value: string): string {
  const packed = Buffer.from(value, "base64url");
  const iv = packed.subarray(0, 12);
  const tag = packed.subarray(12, 28);
  const ciphertext = packed.subarray(28);
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), iv);
  decipher.setAuthTag(tag);
  return Buffer.concat([
    decipher.update(ciphertext),
    decipher.final(),
  ]).toString("utf8");
}

export function createPkcePair(): { verifier: string; challenge: string } {
  const verifier = randomBytes(32).toString("base64url");
  const challenge = createHash("sha256").update(verifier).digest("base64url");
  return { verifier, challenge };
}

export function createOAuthState(): string {
  return randomBytes(16).toString("base64url");
}

export function buildAuthorizeUrl(input: {
  clientId: string;
  redirectUri: string;
  state: string;
  codeChallenge: string;
  scope?: string;
}): string {
  const url = new URL(`${getMcpConfig().baseUrl}/auth/authorize`);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("client_id", input.clientId);
  url.searchParams.set("redirect_uri", input.redirectUri);
  url.searchParams.set("code_challenge", input.codeChallenge);
  url.searchParams.set("code_challenge_method", "S256");
  url.searchParams.set("state", input.state);
  url.searchParams.set("scope", input.scope ?? "mcp:tools");
  return url.toString();
}

export async function registerOAuthClient(input: {
  clientName: string;
  redirectUris: string[];
}): Promise<{ clientId: string }> {
  const response = await fetch(`${getMcpConfig().baseUrl}/auth/register`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({
      client_name: input.clientName,
      redirect_uris: input.redirectUris,
      grant_types: ["authorization_code", "refresh_token"],
      response_types: ["code"],
      token_endpoint_auth_method: "none",
    }),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new McpError(
      "AUTH_REQUIRED",
      `Swiggy client registration failed (${response.status}).`,
      { status: response.status },
    );
  }

  const body = (await response.json()) as { client_id?: string };
  if (!body.client_id) {
    throw new McpError("INVALID_RESPONSE", "No client_id returned.");
  }
  return { clientId: body.client_id };
}

interface TokenResponse {
  access_token: string;
  refresh_token?: string;
  token_type?: string;
  scope?: string;
  expires_in?: number;
}

function toTokens(body: TokenResponse): OAuthTokens {
  return {
    accessToken: body.access_token,
    refreshToken: body.refresh_token,
    tokenType: body.token_type,
    scope: body.scope,
    expiresAt: body.expires_in
      ? new Date(Date.now() + body.expires_in * 1000).toISOString()
      : undefined,
  };
}

async function requestTokens(payload: Record<string, string>): Promise<OAuthTokens> {
  const response = await fetch(`${getMcpConfig().baseUrl}/auth/token`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
    cache: "no-store",
  });

  if (!response.ok) {
    throw new McpError(
      "AUTH_REQUIRED",
      `Swiggy token exchange failed (${response.status}).`,
      { status: response.status },
    );
  }

  const body = (await response.json()) as TokenResponse;
  if (!body.access_token) {
    throw new McpError("INVALID_RESPONSE", "No access_token returned.");
  }
  return toTokens(body);
}

export function exchangeCode(input: {
  code: string;
  codeVerifier: string;
  redirectUri: string;
}): Promise<OAuthTokens> {
  return requestTokens({
    grant_type: "authorization_code",
    code: input.code,
    code_verifier: input.codeVerifier,
    redirect_uri: input.redirectUri,
  });
}

export function refreshAccessToken(refreshToken: string): Promise<OAuthTokens> {
  return requestTokens({
    grant_type: "refresh_token",
    refresh_token: refreshToken,
  });
}

export async function writeOAuthState(state: OAuthState): Promise<void> {
  const store = await cookies();
  store.set(SWIGGY_OAUTH_STATE_COOKIE, encryptSecret(JSON.stringify(state)), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: STATE_MAX_AGE_SECONDS,
  });
}

export async function readOAuthState(): Promise<OAuthState | null> {
  const store = await cookies();
  const value = store.get(SWIGGY_OAUTH_STATE_COOKIE)?.value;
  if (!value) return null;
  try {
    return JSON.parse(decryptSecret(value)) as OAuthState;
  } catch {
    return null;
  }
}

export async function clearOAuthState(): Promise<void> {
  const store = await cookies();
  store.delete(SWIGGY_OAUTH_STATE_COOKIE);
}

export async function writeStoredTokens(tokens: OAuthTokens): Promise<void> {
  const store = await cookies();
  store.set(SWIGGY_TOKEN_COOKIE, encryptSecret(JSON.stringify(tokens)), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 5,
  });
}

export async function readStoredTokens(): Promise<OAuthTokens | null> {
  const store = await cookies();
  const value = store.get(SWIGGY_TOKEN_COOKIE)?.value;
  if (!value) return null;
  try {
    return JSON.parse(decryptSecret(value)) as OAuthTokens;
  } catch (error) {
    // A stale/garbage token cookie (e.g. written under an old encryption key)
    // fails to decrypt. Drop it so the app cleanly shows "Connect Swiggy"
    // instead of silently treating the user as disconnected.
    store.delete(SWIGGY_TOKEN_COOKIE);
    console.warn("[swiggy-oauth] token cookie failed to decrypt; cleared", {
      message: error instanceof Error ? error.message : "unknown",
    });
    return null;
  }
}

export async function clearStoredTokens(): Promise<void> {
  const store = await cookies();
  store.delete(SWIGGY_TOKEN_COOKIE);
}

/**
 * Wrapper-facing token resolver: env token first, then the OAuth cookie.
 * Safe to call outside a request (returns undefined).
 */
export async function resolveMcpAccessToken(): Promise<string | undefined> {
  const envToken = getMcpConfig().accessToken;
  if (envToken) return envToken;

  try {
    const stored = await readStoredTokens();
    if (!stored) return undefined;
    const expiresSoon =
      stored.expiresAt !== undefined &&
      Date.parse(stored.expiresAt) - Date.now() < 60_000;

    if (expiresSoon && stored.refreshToken) {
      const refreshed = await refreshAccessToken(stored.refreshToken);
      await writeStoredTokens(refreshed);
      return refreshed.accessToken;
    }
    return stored.accessToken;
  } catch {
    return undefined;
  }
}
