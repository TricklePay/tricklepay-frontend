import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

import { describe, expect, it } from "vitest";

const DOCS_DIR = join(process.cwd(), "docs");
const INDEX = "README.md";

const indexSource = readFileSync(join(DOCS_DIR, INDEX), "utf8");
const docFiles = readdirSync(DOCS_DIR).filter((name) => name.endsWith(".md") && name !== INDEX);

// Relative links to sibling markdown files, e.g. `[x](x.md)`.
const linked = Array.from(indexSource.matchAll(/\]\(([\w.-]+\.md)\)/g), (m) => m[1]);

describe("docs index", () => {
  it.each(linked)("links only to files that exist: %s", (name) => {
    expect(docFiles, `docs/${INDEX} links to docs/${name}, which does not exist`).toContain(name);
  });

  it.each(docFiles)("lists every document: %s", (name) => {
    expect(linked, `docs/${name} is not listed in docs/${INDEX}`).toContain(name);
  });
});
