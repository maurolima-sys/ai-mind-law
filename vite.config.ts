// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";
import { execSync } from "child_process";
import { readFileSync } from "fs";
import { loadEnv } from "vite";
import { evaluationEnabled } from "./src/lib/evaluationFlag";

// Single source for the build label: bump package.json with each in-app changelog release.
const packageVersion = (
  JSON.parse(readFileSync(new URL("./package.json", import.meta.url), "utf8")) as {
    version: string;
  }
).version;

const commitHash = (() => {
  try {
    return execSync("git rev-parse --short HEAD").toString().trim();
  } catch {
    // Vercel build environment has no git history — use the injected commit SHA instead.
    const vercelSha = process.env["VERCEL_GIT_COMMIT_SHA"];
    return vercelSha ? vercelSha.slice(0, 7) : "unknown";
  }
})();

// Evaluation dashboard: bundled only when enabled (same rule as the route guard),
// so production builds without the flag never ship the internal rubric.
const evaluationBundled = evaluationEnabled(
  process.env["VITE_ENABLE_EVALUATION_DASHBOARD"] ??
    loadEnv("development", process.cwd(), "")["VITE_ENABLE_EVALUATION_DASHBOARD"],
  process.env["NODE_ENV"] !== "production",
);

// App Check debug token: injected only in dev builds, never in production.
// loadEnv with prefix="" reads all variables from .env.local, including VITE_*.
const devEnv = loadEnv("development", process.cwd(), "");
const appCheckDebugToken = (() => {
  if (process.env["NODE_ENV"] === "production") return undefined;
  return (
    devEnv["VITE_FIREBASE_APPCHECK_DEBUG_TOKEN"] ??
    devEnv["FIREBASE_APPCHECK_DEBUG_TOKEN"] ??
    undefined
  );
})();

export default defineConfig({
  tanstackStart: {
    server: { entry: "server" },
  },
  vite: {
    optimizeDeps: {
      exclude: ["pdfjs-dist", "@tanstack/router-core", "seroval"],
    },
    define: {
      __APP_VERSION__: JSON.stringify(packageVersion),
      __BUILD_TIME__: JSON.stringify(new Date().toISOString()),
      __COMMIT_HASH__: JSON.stringify(commitHash),
      __EVALUATION_BUNDLED__: JSON.stringify(evaluationBundled),
      // undefined → the define is omitted entirely in production builds
      ...(appCheckDebugToken !== undefined
        ? { __APPCHECK_DEBUG_TOKEN__: JSON.stringify(appCheckDebugToken) }
        : {}),
    },
  },
});
