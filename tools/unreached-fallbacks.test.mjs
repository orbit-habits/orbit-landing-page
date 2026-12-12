import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("check-copy has no guard or fallback that its inputs never reach", () => {
  const source = read("tools/check-copy.mjs");
  assert.doesNotMatch(
    source,
    /--\(\?:color-\)\?primary/,
    "global.css declares --color-primary only",
  );
  assert.doesNotMatch(source, /bannedHex\.size === 0/, "the token file always fills both sets");
  assert.doesNotMatch(source, /replace\(\/\\\\\/g, "\/"\)/, "git ls-files prints forward slashes");
  assert.doesNotMatch(source, /match\[6\] \?\? ""/, "one of the two value groups always matches");
  assert.doesNotMatch(source, /existsSync/, "both files that it reads are tracked");
});

test("the composition test lists only components that exist", () => {
  const source = read("src/scripts/landing-composition.test.mjs");
  assert.doesNotMatch(
    source,
    /\.filter\(\(name\) => existsSync/,
    "a name without a file is a stale name",
  );
});

test("the programmatic-scroll test loads only modules that exist", () => {
  assert.doesNotMatch(read("src/scripts/programmatic-scroll.test.mjs"), /existsSync/);
});

test("the startup test resolves each relative import to its .ts file", () => {
  const source = read("src/scripts/landing-startup.test.mjs");
  assert.doesNotMatch(
    source,
    /\[`\$\{path\}\.ts`, path\]\.find/,
    "no import resolves to a bare path",
  );
  assert.doesNotMatch(source, /\.filter\(Boolean\)/, "every import resolves");
});
