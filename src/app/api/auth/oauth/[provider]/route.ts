import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { STATE_COOKIE, createOAuthState, oauthConfig } from "@/lib/oauth";
import { appOriginFor, isSecureOrigin } from "@/lib/site";

// GET /api/auth/oauth/google|github → redirect to the provider's consent screen
export async function GET(
  request: Request,
  { params }: { params: Promise<{ provider: string }> }
) {
  const { provider } = await params;
  // The public origin, not `request.url`: behind a proxy the latter is the
  // internal hop, and the redirect_uri would stop matching the provider's.
  const origin = appOriginFor(request);
  const config = oauthConfig(provider, origin);

  if (!config) {
    // Credentials not configured yet — send back with a clear flag
    return NextResponse.redirect(new URL("/login?oauth=setup", origin));
  }

  const state = createOAuthState();
  const cookieStore = await cookies();
  // Only mark it secure when the public origin really is HTTPS: a build served
  // over plain http on localhost would otherwise drop the cookie and fail the
  // very next step.
  cookieStore.set(STATE_COOKIE, state, {
    httpOnly: true,
    sameSite: "lax",
    secure: isSecureOrigin(origin),
    maxAge: 600,
    path: "/",
  });

  const url = new URL(config.authorizeUrl);
  url.searchParams.set("client_id", config.clientId);
  url.searchParams.set("redirect_uri", config.redirectUri);
  url.searchParams.set("response_type", "code");
  url.searchParams.set("scope", config.scope);
  url.searchParams.set("state", state);
  if (provider === "google") {
    url.searchParams.set("access_type", "online");
    url.searchParams.set("prompt", "select_account");
  }

  return NextResponse.redirect(url.toString());
}
