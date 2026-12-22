import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { openPage } from "../../tools/lib/mini-dom.mjs";
import { scriptsFrom } from "./html.test-helper.mjs";

const STORE = "https://apps.apple.com/us/app/orbit/id1234567890";
const HTML = `<main>
  <section id="hero"></section><section id="pricing"></section>
  <section id="ios"></section><section id="faq"></section>
</main>`;
const START = ["desktop-downloads", "page"];

function start({ storeUrl, html = HTML } = {}) {
  const loads = [];
  const names = [...START, "waitlist-section", "waitlist"];
  const page = openPage(html, {
    environment: { PUBLIC_IOS_APP_STORE_URL: storeUrl },
    stubs: Object.fromEntries(
      names.map((name) => [`src/scripts/${name}`, () => (loads.push(name), {})]),
    ),
  });
  page.load("src/pages/index.astro");
  return { ...page, loads };
}

test("the page starts with the download of the visitor's system and its own controls, and no waitlist form", async () => {
  const h = start();
  assert.deepEqual(h.loads, START, "the first script runs before any wait");
  await h.settled();
  assert.deepEqual(h.loads, [...START, "waitlist-section"]);
});

test("the waitlist form loads only when its section comes near, and once", async () => {
  const h = start();
  await h.settled();
  const [near] = h.observers;
  assert.equal(h.observers.length, 1);
  assert.deepEqual([...near.targets], [h.byId("ios")]);
  assert.equal(near.options.rootMargin, "600px", "it is ready before a person can reach it");
  near.callback([{ target: h.byId("ios"), isIntersecting: false }]);
  await h.settled();
  assert.ok(!h.loads.includes("waitlist"));
  h.arrive(h.byId("ios"));
  await h.settled();
  assert.equal(h.loads.filter((name) => name === "waitlist").length, 1);
  assert.equal(near.targets.size, 0, "the watch ends");
});

test("the App Store build watches no waitlist and loads none of its scripts", async () => {
  const h = start({ storeUrl: STORE });
  await h.settled();
  assert.deepEqual(h.loads, START);
  assert.equal(h.observers.length, 0);
});

test("a page with no waitlist section does not fail", async () => {
  const h = start({ html: "<main></main>" });
  await h.settled();
  assert.deepEqual(h.loads, [...START, "waitlist-section"]);
});

test("each page binds its own first controls, and only the home page binds the cards and the plans", () => {
  const importsOf = (source) =>
    [...source.matchAll(/^\s*import "([^"]+)";/gm)].map(([, path]) => path.split("/").at(-1));
  const scripts = (path) =>
    scriptsFrom(
      readFileSync(path, "utf8")
        .replace(/^---[\s\S]*?\n---/, "")
        .match(/<script>[\s\S]*/)[0],
    ).flatMap(({ body }) => importsOf(body));
  const shared = ["i18n", "header", "scenes"];
  assert.deepEqual(scripts("src/pages/404.astro"), shared);
  assert.deepEqual(
    scripts("src/pages/waitlist-confirmed.astro"),
    ["confirmed", ...shared],
    "the texts of the page are there before the language starts",
  );
  assert.deepEqual(importsOf(readFileSync("src/scripts/page.ts", "utf8")), [
    "i18n",
    "cards",
    "header",
    "downloads",
    "plans",
    "titles",
    "scenes",
  ]);
});

test("a page whose scenes do not load gives their room back", async () => {
  for (const [failing, kept] of [
    [false, true],
    [true, false],
  ]) {
    const page = openPage("<html class='scenes'></html>", {
      stubs: {
        "src/scene/scenes.js": () => {
          if (failing) throw new Error("the chunk did not load");
          return {};
        },
      },
    });
    page.load("src/scripts/scenes.ts");
    await page.settled();
    assert.equal(page.document.documentElement.classList.contains("scenes"), kept);
  }
});

test("the page gives a scene its room only when this browser can draw it", () => {
  for (const [name, { stream = true, context = {} }, expected] of [
    ["a browser with WebGL", {}, true],
    ["a browser with no WebGL, or only a slow one", { context: null }, false],
    ["a browser that cannot unpack the models", { stream: false }, false],
  ]) {
    const page = openPage("<html></html>");
    if (stream) page.window.DecompressionStream = class {};
    const asked = [];
    page.document.createElement = () => ({
      getContext: (kind, options) => {
        asked.push([kind, options.failIfMajorPerformanceCaveat]);
        return context;
      },
    });
    page.load("src/scene/boot.js");
    assert.equal(page.document.documentElement.classList.contains("scenes"), expected, name);
    assert.deepEqual(asked, stream ? [["webgl2", true]] : [], name);
  }
});

test("a title below the first screen waits for its arrival, and never with less motion", () => {
  const html = `<main><h2 id="first"><span class="w">One</span></h2>
    <h2 id="later"><span class="w">Two</span> <span class="w">words</span></h2></main>`;
  const run = (reduced) => {
    const page = openPage(html, { reduced });
    page.byId("later").getBoundingClientRect = () => ({ top: 2000 });
    page.load("src/scripts/titles.ts");
    return page;
  };
  const page = run(false);
  const [first, later] = [page.byId("first"), page.byId("later")];
  assert.ok(!first.classList.contains("wait"), "a title on the screen never hides");
  assert.ok(later.classList.contains("wait"));
  page.arrive(later);
  assert.ok(!later.classList.contains("wait"));
  assert.ok(later.classList.contains("said"));
  const calm = run(true);
  assert.ok(!calm.byId("later").classList.contains("wait"));
  assert.equal(calm.observers.length, 0);
});
