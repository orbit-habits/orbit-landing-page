import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const FLOOR_FROM = "7.4.0";
const FLOOR_TO = "11.0.8";

function parse(version) {
  return version
    .split("-")[0]
    .split(".")
    .map((part) => Number.parseInt(part, 10));
}

function compare(left, right) {
  const a = parse(left);
  const b = parse(right);
  for (let index = 0; index < 3; index += 1) {
    if (a[index] !== b[index]) return a[index] - b[index];
  }
  return 0;
}

function findVulnerableCopies(lock) {
  return Object.entries(lock.packages ?? {})
    .filter(([path]) => /(^|\/)node_modules\/minimatch$/.test(path))
    .filter(
      ([, entry]) =>
        compare(entry.version, FLOOR_FROM) >= 0 && compare(entry.version, FLOOR_TO) < 0,
    )
    .map(([path, entry]) => `${path} ${entry.version}`);
}

function findExactPin(pkg) {
  const pin = pkg.overrides?.minimatch;
  if (typeof pin !== "string") return [];
  return /^\d+\.\d+\.\d+$/.test(pin.trim()) ? [pin] : [];
}

const readJson = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));

test("the lockfile holds no minimatch copy below the patched floor", () => {
  assert.deepEqual(findVulnerableCopies(readJson("package-lock.json")), []);
});

test("the minimatch override is a range, not an exact pin", () => {
  assert.deepEqual(findExactPin(readJson("package.json")), []);
});

test("a nested vulnerable copy fails the floor check", () => {
  const lock = {
    packages: {
      "node_modules/minimatch": { version: "11.0.8" },
      "node_modules/foo/node_modules/minimatch": { version: "10.2.6" },
    },
  };
  assert.deepEqual(findVulnerableCopies(lock), ["node_modules/foo/node_modules/minimatch 10.2.6"]);
});

test("a patched copy and an older unaffected copy pass the floor check", () => {
  const lock = {
    packages: {
      "node_modules/minimatch": { version: "11.0.10" },
      "node_modules/bar/node_modules/minimatch": { version: "3.1.2" },
    },
  };
  assert.deepEqual(findVulnerableCopies(lock), []);
});

test("an exact override fails and a caret range passes", () => {
  assert.deepEqual(findExactPin({ overrides: { minimatch: "11.0.9" } }), ["11.0.9"]);
  assert.deepEqual(findExactPin({ overrides: { minimatch: "^11.0.8" } }), []);
  assert.deepEqual(findExactPin({}), []);
});
