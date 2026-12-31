import bundleAnalyzer from "@next/bundle-analyzer";
import type { NextConfig } from "next";

import { assertContractIdForBuild } from "./lib/build-guard";
import packageJson from "./package.json";

// `npm run analyze` sets ANALYZE=true and writes bundle reports to
// .next/analyze/. With the flag unset the wrapper returns the config
// unchanged, so normal builds are unaffected.
const withBundleAnalyzer = bundleAnalyzer({
  enabled: process.env.ANALYZE === "true",
  openAnalyzer: false,
});

const isProd = process.env.NODE_ENV === "production";

// The footer shows the app version so bug reports can name the build. The
// commit comes from the CI or hosting environment when it provides one
// (GitHub Actions, Vercel, Netlify); without it the footer shows the version
// alone.
const commitSha =
  process.env.NEXT_PUBLIC_COMMIT_SHA ||
  process.env.GITHUB_SHA ||
  process.env.VERCEL_GIT_COMMIT_SHA ||
  process.env.COMMIT_REF ||
  "";

const nextConfig: NextConfig = {
  env: {
    NEXT_PUBLIC_APP_VERSION: packageJson.version,
    NEXT_PUBLIC_COMMIT_SHA: commitSha,
  },
  async headers() {
    return [
      {
        // Applies to every route — the wallet-signing flows this protects
        // aren't confined to one page.
        source: "/(.*)",
        headers: [
          // Content-Security-Policy is set per request in middleware.ts so
          // script-src can carry a nonce.
          // Belt-and-braces alongside frame-ancestors 'none' above: older
          // browsers that don't honour CSP frame-ancestors still respect
          // X-Frame-Options, which is what actually stops a stream-cancel or
          // withdraw button from being clickjacked inside a hidden iframe.
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          // The app never needs these browser features, so deny them outright.
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()",
          },
          // HSTS is only sent for production builds, which are expected to sit
          // behind HTTPS. Sending it from `next dev` on http://localhost would
          // pin the browser to https for that host.
          ...(isProd
            ? [
                {
                  key: "Strict-Transport-Security",
                  value: "max-age=31536000; includeSubDomains",
                },
              ]
            : []),
        ],
      },
    ];
  },
};

const makeConfig = (phase: string): NextConfig => {
  process.env.NEXT_PHASE = phase;
  // lib/config.ts cannot enforce this during the build (prerendering has to
  // succeed), so the build fails here instead.
  if (phase === "phase-production-build") {
    assertContractIdForBuild();
  }
  return withBundleAnalyzer(nextConfig);
};

export default makeConfig;
