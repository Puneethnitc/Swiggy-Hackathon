import { NextResponse, type NextRequest } from "next/server";
import { getMcpConfig } from "@/shared/config/env";
import {
  clearOAuthState,
  exchangeCode,
  readOAuthState,
  writeStoredTokens,
} from "@/shared/mcp/oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: NextRequest) {
  const url = new URL(request.url);
  const oauthError = url.searchParams.get("error");
  if (oauthError) {
    return NextResponse.redirect(
      new URL(`/?swiggy=error&reason=${encodeURIComponent(oauthError)}`, url),
    );
  }

  const code = url.searchParams.get("code");
  const state = url.searchParams.get("state");
  const stored = await readOAuthState();

  if (!code || !state || !stored || stored.state !== state) {
    return NextResponse.json(
      { error: "invalid_state", detail: "OAuth state did not match." },
      { status: 400 },
    );
  }

  try {
    const tokens = await exchangeCode({
      code,
      codeVerifier: stored.verifier,
      redirectUri: getMcpConfig().redirectUri,
    });
    await writeStoredTokens(tokens);
    await clearOAuthState();
    return NextResponse.redirect(new URL("/?swiggy=connected", url));
  } catch (error) {
    console.error("[swiggy-oauth] token exchange failed", {
      message: error instanceof Error ? error.message : "unknown",
    });
    return NextResponse.redirect(new URL("/?swiggy=error", url));
  }
}
