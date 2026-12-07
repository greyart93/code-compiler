export const SITE_NAME = "CodeVit";

/**
 * Hosts that only exist on the machine running the app. Requests on these keep
 * their own port, but only while the configured origin is unset or loopback too
 * — so `next dev --port 3001` works, and a proxy in front of a loopback
 * listener still cannot override a public `APP_URL`.
 */
const LOOPBACK_HOST = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/i;

/**
 * The one configured public origin of this app.
 *
 * `APP_URL` is the canonical name. The other variables have been read by
 * different features over time; they are accepted as fallbacks here so a call
 * site never has to guess, but nothing should build URLs from `request.url`:
 * behind a proxy that URL is the internal hop (`http://localhost:3000`), which
 * breaks redirect URIs registered with an OAuth provider.
 */
export function configuredAppOrigin(): string | null {
  const raw = [
    process.env.APP_URL,
    process.env.NEXT_PUBLIC_APP_URL,
    process.env.APP_ORIGIN,
    process.env.NEXT_PUBLIC_SITE_URL,
  ]
    .map((value) => value?.trim())
    .find((value) => Boolean(value));
  if (!raw) return null;
  try {
    return new URL(raw).origin;
  } catch {
    // A malformed value should not take the whole app down; ignore it.
    return null;
  }
}

export function isLoopbackHost(host: string | null | undefined): boolean {
  return Boolean(host && LOOPBACK_HOST.test(host));
}

function hostOf(origin: string): string | null {
  try {
    return new URL(origin).host;
  } catch {
    return null;
  }
}

/** The configured origin, but only when it is a real public origin. */
function publicConfiguredOrigin(): string | null {
  const configured = configuredAppOrigin();
  if (!configured) return null;
  return isLoopbackHost(hostOf(configured)) ? null : configured;
}

/**
 * Public origin to build absolute URLs with (redirects, OAuth callback).
 *
 * Production always uses the configured origin: behind a proxy `request.url` is
 * the internal hop (`http://localhost:3000`), and a `redirect_uri` built from it
 * no longer matches the provider's registration. Development keeps a narrow
 * exception for a browser on loopback, so a dev server on any port still works
 * while `APP_URL` describes where the app is actually deployed.
 */
export function appOriginFor(request: Request): string {
  const url = new URL(request.url);
  const configured = publicConfiguredOrigin();
  if (process.env.NODE_ENV === "production") return configured ?? url.origin;
  if (isLoopbackHost(url.host)) return url.origin;
  return configured ?? url.origin;
}

/**
 * Same decision for code that has headers but no `Request` (e.g. the session
 * cookie). Loopback always stays plain http: a `Secure` cookie on http is
 * dropped by the browser, so the sign-in would "succeed" and sign you out.
 * With nothing configured, a public host is assumed to be https in production.
 */
export function appOriginForHost(host: string | null | undefined): string {
  if (isLoopbackHost(host)) return `http://${host}`;
  const configured = publicConfiguredOrigin();
  if (configured) return configured;
  if (!host) return configuredAppOrigin() ?? "http://localhost:3000";
  return process.env.NODE_ENV === "production" ? `https://${host}` : `http://${host}`;
}

export function isSecureOrigin(origin: string): boolean {
  try {
    return new URL(origin).protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Canonical origin used by metadata, robots.txt and sitemap.xml.
 * Set APP_URL to the deployed origin; localhost is only a development fallback.
 */
export const SITE_URL = new URL(configuredAppOrigin() ?? "http://localhost:3000");
