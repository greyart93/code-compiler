/**
 * pg-connection-string prints a security warning for the legacy `sslmode`
 * values `prefer`, `require` and `verify-ca`, because it currently treats them
 * as `verify-full` and a future major version will give them libpq's weaker
 * semantics (encrypt, but do not verify the certificate).
 *
 * We already get `verify-full` behaviour today, so pin it explicitly: the
 * warning disappears and a dependency upgrade cannot quietly downgrade TLS
 * verification. A URL without `sslmode` is left exactly as it is.
 */
const LEGACY_SSL_MODES = new Set(["prefer", "require", "verify-ca"]);

export function normalizeDatabaseUrl(url: string | undefined): string | undefined {
  if (!url) return url;

  return url.replace(
    /([?&]sslmode=)([^&]*)/g,
    (match: string, prefix: string, value: string) =>
      LEGACY_SSL_MODES.has(value.toLowerCase()) ? `${prefix}verify-full` : match
  );
}
