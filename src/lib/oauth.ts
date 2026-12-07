import { createHmac, randomBytes, timingSafeEqual } from "crypto";

export const STATE_COOKIE = "codevit_oauth_state";

/** How long a provider round trip may take before its state is refused. */
const STATE_TTL_MS = 10 * 60_000;

function stateSecret() {
  return process.env.AUTH_SECRET ?? "dev-secret-change-me";
}

function signState(value: string) {
  return createHmac("sha256", stateSecret()).update(value).digest("base64url");
}

type OAuthProvider = "google" | "github";

export type OAuthConfig = {
  provider: OAuthProvider;
  clientId: string;
  clientSecret: string;
  authorizeUrl: string;
  tokenUrl: string;
  userUrl: string;
  scope: string;
  redirectUri: string;
};

export function isOAuthProvider(provider: string): provider is OAuthProvider {
  return provider === "google" || provider === "github";
}

/**
 * Builds the provider config. `origin` is the public origin of this app, used to
 * build the callback URL that must match the one registered with the provider.
 * Callers resolve it with `appOriginFor(request)` in `@/lib/site`, which prefers
 * the configured `APP_URL` over the request URL a proxy may have rewritten.
 */
export function oauthConfig(provider: string, origin: string): OAuthConfig | null {
  if (!isOAuthProvider(provider)) return null;

  const isGoogle = provider === "google";
  const clientId = isGoogle ? process.env.GOOGLE_CLIENT_ID : process.env.GITHUB_CLIENT_ID;
  const clientSecret = isGoogle
    ? process.env.GOOGLE_CLIENT_SECRET
    : process.env.GITHUB_CLIENT_SECRET;
  if (!clientId || !clientSecret) return null;

  const originBase = origin.replace(/\/+$/, "");

  return isGoogle
    ? {
        provider,
        clientId,
        clientSecret,
        authorizeUrl: "https://accounts.google.com/o/oauth2/v2/auth",
        tokenUrl: "https://oauth2.googleapis.com/token",
        userUrl: "https://www.googleapis.com/oauth2/v2/userinfo",
        scope: "openid email profile",
        redirectUri: `${originBase}/api/auth/oauth/google/callback`,
      }
    : {
        provider,
        clientId,
        clientSecret,
        authorizeUrl: "https://github.com/login/oauth/authorize",
        tokenUrl: "https://github.com/login/oauth/access_token",
        userUrl: "https://api.github.com/user",
        scope: "read:user user:email",
        redirectUri: `${originBase}/api/auth/oauth/github/callback`,
      };
}

/**
 * A self-verifying state: `<issued-at>.<nonce>.<hmac>`.
 *
 * It used to be a bare random string checked against a cookie, which meant any
 * cookie loss — a second login tab overwriting it, a cookie blocker, a tab left
 * open past the ten-minute window — came back as "session expired" and made the
 * learner sign in twice. The signature cannot be forged, so the callback can
 * validate the state without depending on the cookie surviving.
 */
export function createOAuthState() {
  const issued = Date.now().toString(36);
  const nonce = randomBytes(12).toString("hex");
  return `${issued}.${nonce}.${signState(`${issued}.${nonce}`)}`;
}

export function verifyOAuthState(state: string | null | undefined): boolean {
  if (!state) return false;
  const [issued, nonce, signature] = state.split(".");
  if (!issued || !nonce || !signature) return false;

  const expected = signState(`${issued}.${nonce}`);
  const given = Buffer.from(signature);
  const wanted = Buffer.from(expected);
  if (given.length !== wanted.length || !timingSafeEqual(given, wanted)) return false;

  const at = parseInt(issued, 36);
  return Number.isFinite(at) && Date.now() - at <= STATE_TTL_MS;
}
