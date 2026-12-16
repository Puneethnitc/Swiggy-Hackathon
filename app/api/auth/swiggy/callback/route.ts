import { NextResponse, type NextRequest } from "next/server";
import { getMcpConfig } from "@/shared/config/env";
import {
  SWIGGY_OAUTH_STATE_COOKIE,
  SWIGGY_TOKEN_COOKIE,
  encodeTokens,
  exchangeCode,
  readOAuthState,
  tokenCookieOptions,
} from "@/shared/mcp/oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const oauthError = url.searchParams.get("error");
  if (oauthError) {
    return NextResponse.redirect(
      new URL(
        `/group-orders/new?swiggy=error&reason=${encodeURIComponent(oauthError)}`,
        url,
      ),
    );
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const stored = await readOAuthState();

  if (!code || !state || !stored || stored.state !== state) {
    return NextResponse.redirect(
      new URL(`/group-orders/new?swiggy=error&reason=invalid_state`, url),
    );
  }

  try {
    const tokens = await exchangeCode({
      code,
      codeVerifier: stored.verifier,
      redirectUri: getMcpConfig().redirectUri,
    });
    const response = NextResponse.redirect(
      new URL(`/group-orders/new?swiggy=connected`, url),
    );
    // Set cookies directly on the redirect Response. Mutating cookies() and
    // returning a manual NextResponse.redirect is NOT reliably merged in
    // Next.js 16, which left the host disconnected after a successful OAuth.
    response.cookies.set(
      SWIGGY_TOKEN_COOKIE,
      encodeTokens(tokens),
      tokenCookieOptions(),
    );
    response.cookies.delete(SWIGGY_OAUTH_STATE_COOKIE);
    return response;
  } catch (error) {
    console.error("[swiggy-oauth] token exchange failed", {
      message: error instanceof Error ? error.message : "unknown",
    });
    return NextResponse.redirect(
      new URL(`/group-orders/new?swiggy=error&reason=token_exchange`, url),
    );
  }
}