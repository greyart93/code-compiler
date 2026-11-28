import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  // Mirrors the `@/*` path in tsconfig.json so a pure module that imports with
  // the app's alias (e.g. src/lib/guide-payload.ts) is testable unchanged.
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    // Only the pure modules: nothing here touches the database or the DOM.
    include: ["src/lib/__tests__/**/*.test.ts"],
    environment: "node",
  },
});
