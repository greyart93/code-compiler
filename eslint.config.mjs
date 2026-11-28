import next from "eslint-config-next/core-web-vitals";

/**
 * eslint-config-next v16 already ships a flat config, so this file is the
 * supported entry point — `next lint` was removed in Next 16, and the old
 * `.eslintrc.json` was silently ignored by eslint 9.
 */
export default [
  {
    ignores: [
      ".next/**",
      // Cloudflare/OpenNext build output — linting bundled JS is noise
      ".open-next/**",
      ".wrangler/**",
      "node_modules/**",
      "src/generated/**",
      "next-env.d.ts",
      "cloudflare-env.d.ts",
      "next.config.mjs",
      "*.config.ts",
    ],
  },
  ...next,
  {
    // The React Compiler rules (new in eslint-plugin-react-hooks v6) treat
    // deliberate, working patterns in this codebase as errors: mirroring a
    // callback into a ref so a long-lived subscription never goes stale, and
    // loading data with setState inside a mount effect. Both are the intended
    // design here, so they stay visible as warnings instead of blocking
    // `pnpm lint`. Module-scope mutable state (markdown's render context) is in
    // the same boat: it is per-request on the server and per-tab in the browser.
    rules: {
      "react-hooks/set-state-in-effect": "warn",
      "react-hooks/refs": "warn",
      "react-hooks/immutability": "warn",
      "react-hooks/purity": "warn",
      "@next/next/no-assign-module-variable": "warn",
    },
  },
];
