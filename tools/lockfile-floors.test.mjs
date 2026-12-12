import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const FLOORS = [
  { name: "minimatch", from: "7.4.0", to: "11.0.8" },
  { name: "css-what", from: "3.0.0", to: "8.1.0" },
];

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

function findVulnerableCopies(lock, { name, from, to }) {
  return Object.entries(lock.packages ?? {})
    .filter(([path]) => `/${path}`.endsWith(`/node_modules/${name}`))
    .filter(([, entry]) => compare(entry.version, from) >= 0 && compare(entry.version, to) < 0)
    .map(([path, entry]) => `${path} ${entry.version}`);
}

function findExactPin(pkg, { name }) {
  const pin = pkg.overrides?.[name];
  if (typeof pin !== "string") return [];
  return /^\d+\.\d+\.\d+$/.test(pin.trim()) ? [pin] : [];
}

const readJson = (path) => JSON.parse(readFileSync(new URL(`../${path}`, import.meta.url), "utf8"));

const [minimatch, cssWhat] = FLOORS;

for (const floor of FLOORS) {
  test(`the lockfile holds no ${floor.name} copy below the patched floor`, () => {
    assert.deepEqual(findVulnerableCopies(readJson("package-lock.json"), floor), []);
  });

  test(`the ${floor.name} override is a range, not an exact pin`, () => {
    assert.deepEqual(findExactPin(readJson("package.json"), floor), []);
  });
}

test("a nested vulnerable copy fails the floor check", () => {
  const lock = {
    packages: {
      "node_modules/minimatch": { version: "11.0.8" },
      "node_modules/foo/node_modules/minimatch": { version: "10.2.6" },
    },
  };
  assert.deepEqual(findVulnerableCopies(lock, minimatch), [
    "node_modules/foo/node_modules/minimatch 10.2.6",
  ]);
});

test("a patched copy and an older unaffected copy pass the floor check", () => {
  const lock = {
    packages: {
      "node_modules/minimatch": { version: "11.0.10" },
      "node_modules/bar/node_modules/minimatch": { version: "3.1.2" },
    },
  };
  assert.deepEqual(findVulnerableCopies(lock, minimatch), []);
});

test("an exact override fails and a caret range passes", () => {
  assert.deepEqual(findExactPin({ overrides: { minimatch: "11.0.9" } }, minimatch), ["11.0.9"]);
  assert.deepEqual(findExactPin({ overrides: { minimatch: "^11.0.8" } }, minimatch), []);
  assert.deepEqual(findExactPin({}, minimatch), []);
});

test("a nested vulnerable css-what copy fails the floor check", () => {
  const lock = {
    packages: {
      "node_modules/css-what": { version: "8.1.0" },
      "node_modules/foo/node_modules/css-what": { version: "6.2.2" },
    },
  };
  assert.deepEqual(findVulnerableCopies(lock, cssWhat), [
    "node_modules/foo/node_modules/css-what 6.2.2",
  ]);
});

test("a patched css-what copy and an older unaffected copy pass the floor check", () => {
  const lock = {
    packages: {
      "node_modules/css-what": { version: "8.1.0" },
      "node_modules/bar/node_modules/css-what": { version: "2.1.3" },
    },
  };
  assert.deepEqual(findVulnerableCopies(lock, cssWhat), []);
});

test("an exact css-what override fails and a caret range passes", () => {
  assert.deepEqual(findExactPin({ overrides: { "css-what": "8.1.0" } }, cssWhat), ["8.1.0"]);
  assert.deepEqual(findExactPin({ overrides: { "css-what": "^8.1.0" } }, cssWhat), []);
});
