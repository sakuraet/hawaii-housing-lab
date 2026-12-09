import path from "node:path";
import type { NextConfig } from "next";

// The URL prefix the site is served under: empty for `npm run dev` and a
// local build, "/hawaii-housing-lab" on GitHub Pages (set by
// .github/workflows/deploy-pages.yml)
const basePath = process.env.PAGES_BASE_PATH ?? "";

const nextConfig: NextConfig = {
  // the repo root holds the lockfile and the engine this app imports
  turbopack: { root: path.join(import.meta.dirname, "..") },
  outputFileTracingRoot: path.join(import.meta.dirname, ".."),
  // the dashboard is one page that runs in the browser, so `next build`
  // writes plain files to out/ that any static host can serve
  output: "export",
  basePath,
  // the data loaders fetch /data/... themselves, so they need the prefix too
  env: { NEXT_PUBLIC_BASE_PATH: basePath },
};

export default nextConfig;
