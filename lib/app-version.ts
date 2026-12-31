/**
 * The app version shown in the footer, so bug reports can say which build a
 * user runs.
 *
 * `next.config.ts` copies the version from `package.json` and, when the build
 * environment provides one, the commit sha into these public variables at
 * build time.
 */

/** Length of the short commit sha shown next to the version. */
const SHORT_SHA_LENGTH = 7;

export interface AppVersion {
  /** The `version` field of `package.json`, e.g. `0.1.0`. */
  version: string;
  /** The short commit sha, or `null` when the build did not know it. */
  commit: string | null;
}

/** Reads the build-time version and commit sha. */
export function readAppVersion(
  env: Record<string, string | undefined> = {
    NEXT_PUBLIC_APP_VERSION: process.env.NEXT_PUBLIC_APP_VERSION,
    NEXT_PUBLIC_COMMIT_SHA: process.env.NEXT_PUBLIC_COMMIT_SHA,
  },
): AppVersion {
  const version = env.NEXT_PUBLIC_APP_VERSION?.trim() || "unknown";
  const sha = env.NEXT_PUBLIC_COMMIT_SHA?.trim() ?? "";
  const commit = /^[0-9a-f]{7,40}$/i.test(sha)
    ? sha.slice(0, SHORT_SHA_LENGTH).toLowerCase()
    : null;
  return { version, commit };
}

/** Formats the version for display, e.g. `v0.1.0 (1a2b3c4)`. */
export function formatAppVersion({ version, commit }: AppVersion): string {
  const label = version === "unknown" ? "version unknown" : `v${version}`;
  return commit ? `${label} (${commit})` : label;
}
