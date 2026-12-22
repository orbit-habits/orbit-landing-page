import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { appStoreEntryUrl } from "../src/config/app-store.ts";
import { scriptsFrom } from "../src/scripts/html.test-helper.mjs";

const storeUrl = appStoreEntryUrl(process.env.PUBLIC_IOS_APP_STORE_URL);
const chunks = readdirSync("dist/_astro").filter((name) => name.endsWith(".js"));
const read = (chunk) => readFileSync(`dist/_astro/${chunk}`, "utf8");
const named = (name) => chunks.filter((file) => file.startsWith(`${name}.`));
const found = (chunk, pattern) => [...read(chunk).matchAll(pattern)].map(([, file]) => file);
const staticImports = (chunk) =>
  found(chunk, /(?:import|export)\s*(?:[^"'`(;]*?from\s*)?["'`]\.\/([^"'`]+\.js)["'`]/g);
const dynamicImports = (chunk) => found(chunk, /import\(\s*["'`]\.\/([^"'`]+\.js)["'`]\s*\)/g);

/** The chunks that a page asks for before anything comes into view: its scripts and their static imports. */
function startOf(page) {
  const seen = new Set();
  const visit = (chunk) => {
    if (seen.has(chunk)) return;
    seen.add(chunk);
    staticImports(chunk).forEach(visit);
  };
  const html = readFileSync(`dist/${page}`, "utf8");
  for (const { attributes } of scriptsFrom(html))
    if (attributes.src) visit(attributes.src.replace("/_astro/", ""));
  for (const [tag] of html.matchAll(/<link\b[^>]*rel="modulepreload"[^>]*>/g))
    visit(tag.match(/href="\/_astro\/([^"]+)"/)[1]);
  return [...seen];
}

const pages = ["index.html", "404.html", "waitlist-confirmed/index.html"];
const isScene = (code) => /["'`]c-hero["'`]|webgl2|BufferGeometry|drawImage/.test(code);
const THREE = /BufferGeometry|isBufferAttribute|isObject3D|Quaternion/;

test("the build holds three in chunks of its own", () => {
  assert.ok(
    chunks.some((chunk) => THREE.test(read(chunk))),
    "the check below knows the library",
  );
  assert.equal(named("stage").length, 1);
});

for (const page of pages) {
  test(`${page}: no start chunk holds three, the stage or a scene`, () => {
    const start = startOf(page);
    assert.ok(start.length >= 4, "the check follows the start scripts");
    for (const chunk of start) {
      assert.doesNotMatch(read(chunk), THREE, chunk);
      if (!chunk.startsWith("boot.")) assert.ok(!isScene(read(chunk)), chunk);
    }
    const [loader] = start.flatMap(dynamicImports).filter((chunk) => chunk.startsWith("scenes."));
    assert.ok(loader, "the start asks for the small loader of the scenes later");
    assert.doesNotMatch(read(loader), THREE);
    assert.deepEqual(
      staticImports(loader).filter((chunk) => THREE.test(read(chunk))),
      [],
      "the loader waits before it asks for three",
    );
    assert.ok(dynamicImports(loader).includes(named("stage")[0]));
  });
}

test("the production build has no window.stages", () => {
  for (const chunk of chunks)
    assert.doesNotMatch(read(chunk), /["'`]stages["'`]|\.stages\b/, chunk);
  assert.deepEqual(named("checks"), []);
});

test("the page loads the waitlist on demand, and only the waitlist build has it", () => {
  const start = startOf("index.html");
  for (const name of ["waitlist-section", "waitlist"]) {
    const files = named(name);
    assert.equal(files.length, storeUrl ? 0 : 1, `${name} follows the build state`);
    for (const file of files) {
      assert.ok(!start.includes(file), `${name} is no start chunk`);
      assert.ok(start.flatMap(dynamicImports).includes(file), `the page can load ${name}`);
    }
  }
});

test("the secondary pages load no script of the cards, the plans, the downloads or the waitlist", () => {
  const own = {
    cards: "[data-card=",
    plans: "[data-period]",
    downloads: "downloads-panel",
    waitlist: "waitlist-send",
    section: "data-ios-trigger",
    "desktop downloads": "data-hero-download-label",
  };
  const home = [...startOf("index.html"), ...startOf("index.html").flatMap(dynamicImports)];
  for (const [name, mark] of Object.entries(own)) {
    const waits = storeUrl && ["waitlist", "section"].includes(name);
    assert.equal(
      home.some((chunk) => read(chunk).includes(mark)),
      !waits,
      `the home page: ${name}`,
    );
    for (const page of pages.slice(1)) {
      const start = startOf(page);
      for (const chunk of [...start, ...start.flatMap(dynamicImports)])
        assert.ok(!read(chunk).includes(mark), `${page} loads ${name} in ${chunk}`);
    }
  }
});

test("only the confirmation page loads the texts of the confirmation", () => {
  for (const page of pages) {
    const start = startOf(page);
    const chunks = [...start, ...start.flatMap(dynamicImports)];
    assert.equal(
      chunks.some((chunk) => read(chunk).includes("waitlistConfirmed.")),
      page.startsWith("waitlist-confirmed"),
      page,
    );
  }
});
