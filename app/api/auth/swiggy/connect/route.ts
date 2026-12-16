import { NextResponse } from "next/server";
import { getMcpConfig } from "@/shared/config/env";
import {
  SWIGGY_OAUTH_STATE_COOKIE,
  buildAuthorizeUrl,
  createOAuthState,
  createPkcePair,
  encodeOAuthState,
  oauthStateCookieOptions,
  registerOAuthClient,
} from "@/shared/mcp/oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const config = getMcpConfig();

  // Resolve client id: env value first, otherwise dynamic registration.
  let clientId = config.clientId;
  if (!clientId) {
    try {
      const registered = await registerOAuthClient({
        clientName: "Swiggy Campus Group Orders",
        redirectUris: [config.redirectUri],
      });
      clientId = registered.clientId;
    } catch (error) {
      return NextResponse.json(
        {
          error: "oauth_setup_failed",
          detail:
            error instanceof Error ? error.message : "unknown error",
        },
        { status: 500 },
      );
    }
  }

  const { verifier, challenge } = createPkcePair();
  const state = createOAuthState();

  const url = buildAuthorizeUrl({
    clientId,
    redirectUri: config.redirectUri,
    state,
    codeChallenge: challenge,
  });

  const response = NextResponse.redirect(url);
  // Set the PKCE state cookie directly on the redirect Response (same reason
  // as the callback: cookies() mutations are not reliably merged onto a
  // manual NextResponse.redirect in Next.js 16).
  response.cookies.set(
    SWIGGY_OAUTH_STATE_COOKIE,
    encodeOAuthState({ state, verifier, createdAt: new Date().toISOString() }),
    oauthStateCookieOptions(),
  );
  return response;
}