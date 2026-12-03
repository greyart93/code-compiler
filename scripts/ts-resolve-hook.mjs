// Node runs the TypeScript lesson files directly (`--experimental-strip-types`),
// but they import each other without a file extension — the Next bundler
// resolves that, plain Node does not (`ERR_MODULE_NOT_FOUND`). This hook tries
// the TypeScript extensions before giving up. Registered by
// scripts/gen-colab-notebooks.mjs; it is not used by the app.
export async function resolve(specifier, context, next) {
  if (specifier.startsWith(".") && !/\.[cm]?[jt]sx?$/.test(specifier)) {
    for (const suffix of [".ts", ".tsx", "/index.ts"]) {
      try {
        return await next(specifier + suffix, context);
      } catch {
        // fall through to the next candidate
      }
    }
  }
  return next(specifier, context);
}
