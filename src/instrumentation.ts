import { configuredAppOrigin, isLoopbackHost } from "@/lib/site";

/**
 * A production deploy behind a proxy gets the internal hop from `request.url`,
 * not the public host, so `APP_URL` is what makes OAuth `redirect_uri` values,
 * `Secure` session cookies, metadata and sitemap URLs point at the real site.
 *
 * Two ways that silently break: no origin at all, or an origin that names this
 * machine. Both fall back to a host the browser cannot reach, which shows up as
 * a sign-in that returns somewhere else — say so at boot instead.
 */
export function warnIfAppUrlUnusable() {
  if (process.env.NODE_ENV !== "production") return;

  const configured = configuredAppOrigin();

  if (!configured) {
    console.warn(
      "APP_URL is not set. OAuth redirect URIs, `secure` session cookies, metadata and sitemap URLs are falling back to the request origin, which a proxy may rewrite — sign-in can then return to the wrong host or drop the session. Set APP_URL to the public origin, e.g. APP_URL=\"https://your-domain.com\"."
    );
    return;
  }

  const host = (() => {
    try {
      return new URL(configured).host;
    } catch {
      return null;
    }
  })();

  if (isLoopbackHost(host)) {
    console.warn(
      `APP_URL is set to ${configured}, which only exists on this machine. Production OAuth redirect URIs (and any absolute URL built from APP_URL) will point at localhost instead of the public site, and a request that arrives over loopback loses its \`secure\` session cookie. Set APP_URL to the public origin, e.g. APP_URL="https://your-domain.com".`
    );
  }
}

/**
 * Server boot hook (Next calls this once per server process).
 *
 * The database is in another region and a fresh TLS connection costs seconds,
 * so the first page load after `next dev` used to stall while four connections
 * handshook in parallel. Opening the pool up front moves that cost to startup.
 */
export async function register() {
  warnIfAppUrlUnusable();

  if (process.env.NEXT_RUNTIME !== "nodejs") return;

  const { prisma } = await import("@/lib/db");
  const connections = 3;

  try {
    await Promise.all(
      Array.from({ length: connections }, () => prisma.$queryRaw`SELECT 1`)
    );
  } catch (error) {
    console.error("database warm-up failed:", error);
  }
}
