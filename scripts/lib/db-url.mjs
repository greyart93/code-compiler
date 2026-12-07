/**
 * pg prints a security warning for the legacy `sslmode` values `prefer`,
 * `require` and `verify-ca`, because it treats them as `verify-full` today and
 * a future major version will give them libpq's weaker semantics (encrypt but
 * do not verify the certificate).
 *
 * Scripts here open `pg` directly, so they need the same pin the app applies in
 * `src/lib/db-url.ts`: rewriting the alias to `verify-full` keeps today's
 * behaviour exactly and stops the warning. Anything else is left untouched.
 */
const LEGACY_SSL_MODES = new Set(["prefer", "require", "verify-ca"]);

export function normalizeDatabaseUrl(url) {
  if (!url) return url;

  return url.replace(
    /([?&]sslmode=)([^&]*)/g,
    (match, prefix, value) =>
      LEGACY_SSL_MODES.has(value.toLowerCase()) ? `${prefix}verify-full` : match
  );
}
