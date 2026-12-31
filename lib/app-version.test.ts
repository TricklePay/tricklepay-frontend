import { describe, expect, it } from "vitest";

import { formatAppVersion, readAppVersion } from "./app-version";

describe("readAppVersion", () => {
  it("reads the version and shortens the commit sha", () => {
    expect(
      readAppVersion({
        NEXT_PUBLIC_APP_VERSION: "0.1.0",
        NEXT_PUBLIC_COMMIT_SHA: "19C1594ABCDEF0123456789ABCDEF0123456789A",
      }),
    ).toEqual({ version: "0.1.0", commit: "19c1594" });
  });

  it("leaves the commit out when the build did not provide one", () => {
    expect(readAppVersion({ NEXT_PUBLIC_APP_VERSION: "0.1.0" })).toEqual({
      version: "0.1.0",
      commit: null,
    });
  });

  it("ignores a commit value that is not a sha", () => {
    expect(
      readAppVersion({ NEXT_PUBLIC_APP_VERSION: "0.1.0", NEXT_PUBLIC_COMMIT_SHA: "main" }).commit,
    ).toBeNull();
  });

  it("falls back to unknown when the version is missing", () => {
    expect(readAppVersion({}).version).toBe("unknown");
  });
});

describe("formatAppVersion", () => {
  it("shows the version with the short commit", () => {
    expect(formatAppVersion({ version: "0.1.0", commit: "19c1594" })).toBe("v0.1.0 (19c1594)");
  });

  it("shows the version alone without a commit", () => {
    expect(formatAppVersion({ version: "0.1.0", commit: null })).toBe("v0.1.0");
  });

  it("says when the version is unknown", () => {
    expect(formatAppVersion({ version: "unknown", commit: null })).toBe("version unknown");
  });
});
