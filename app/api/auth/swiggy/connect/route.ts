import { NextResponse, type NextRequest } from "next/server";
import { getMcpConfig } from "@/shared/config/env";
import {
  buildAuthorizeUrl,
  createOAuthState,
  createPkcePair,
  registerOAuthClient,
  writeOAuthState,
} from "@/shared/mcp/oauth";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: NextRequest) {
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

  await writeOAuthState({ state, verifier, createdAt: new Date().toISOString() });

  return NextResponse.redirect(url);
}
