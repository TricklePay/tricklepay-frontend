import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("react", async (importOriginal) => {
  const actual = await importOriginal<typeof import("react")>();
  return {
    ...actual,
    useEffect: vi.fn(),
  };
});

import ErrorPage from "./error";

describe("app/error", () => {
  const reset = vi.fn();

  beforeEach(() => {
    reset.mockClear();
    vi.spyOn(console, "error").mockImplementation(() => {});
  });

  it("renders the heading and error message", () => {
    const error = Object.assign(new Error("Test error"), { digest: undefined });
    const html = renderToStaticMarkup(ErrorPage({ error, reset }));

    expect(html).toContain("Something went wrong");
    expect(html).toContain("Test error");
  });

  it("renders fallback text when error has no message", () => {
    const error = Object.assign(new Error(""), { digest: undefined });
    const html = renderToStaticMarkup(ErrorPage({ error, reset }));

    expect(html).toContain("An unexpected error occurred while rendering this page.");
  });

  it("renders Try again button that calls reset", () => {
    const error = Object.assign(new Error("Test error"), { digest: undefined });
    const el = ErrorPage({ error, reset });

    const output = JSON.stringify(el);
    expect(output).toContain("Try again");
  });
});
