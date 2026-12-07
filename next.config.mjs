// The Java backend lessons moved out of the `java` track into their own tracks.
// Lesson ids did not change, so every old /learn/java/jv-3x URL keeps working
// with a permanent redirect to where the lesson now lives. Redirects run before
// the filesystem, so these are real 308s and not a 200 with a 404 page.
const SPRING_LESSONS = ["jv-34", "jv-35", "jv-36", "jv-37", "jv-38", "jv-39", "jv-40", "jv-41"];
const HIBERNATE_LESSONS = ["jv-42", "jv-43", "jv-44", "jv-45", "jv-46", "jv-47"];

/** @type {import('next').NextConfig} */
const nextConfig = {
  // Opening the dev server on 127.0.0.1 made Next block its HMR websocket, so
  // React never hydrated and async pages stayed on their loading state.
  allowedDevOrigins: ["127.0.0.1"],
  // nextstepjs ships ESM only
  transpilePackages: ["nextstepjs"],
  images: {
    unoptimized: true,
  },
  // These packages contain native binaries or hashed runtime paths that esbuild cannot
  // bundle for Cloudflare Workers. They are not needed at runtime:
  // - @prisma/client: the generated client in src/generated/prisma is pure TS; the runtime
  //   package is only used for type re-exports and is replaced by the driver adapter.
  // - sharp / @img/sharp-win32-x64: native .node binaries, not compatible with Workers.
  //   The app does not use next/image.
  serverExternalPackages: [
    "@prisma/client",
    "sharp",
    "@img/sharp-win32-x64",
  ],
  experimental: {
    agentUpgrade: "security",
  },
  async redirects() {
    return [
      ...SPRING_LESSONS.map((id) => ({
        source: `/learn/java/${id}`,
        destination: `/learn/spring-boot/${id}`,
        permanent: true,
      })),
      ...HIBERNATE_LESSONS.map((id) => ({
        source: `/learn/java/${id}`,
        destination: `/learn/hibernate/${id}`,
        permanent: true,
      })),
    ];
  },
};

export default nextConfig;
