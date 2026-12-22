import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import * as three from "three";
import { openPage } from "./lib/mini-dom.mjs";
import { stylesheetRules } from "./lib/stylesheet-rules.mjs";

const html = readFileSync("dist/index.html", "utf8");
const COMPONENT = "src/scene/PauseMotion.astro";

function open({ scenes = true, ...options } = {}) {
  const renderer = { ready: true, lost: false, canvas: { height: 0 }, render() {}, upload() {} };
  const page = openPage(html, {
    ...options,
    globals: { devicePixelRatio: 1, reportError: assert.ifError },
    stubs: {
      "src/scene/three": () => three,
      "src/scene/renderer.js": () => ({
        Renderer: function Renderer() {
          return renderer;
        },
      }),
      "src/scene/mascot.js": () => ({}),
      "src/scene/solids.js": () => ({}),
      "src/scene/habits.js": () => ({ loadHabits: async () => {} }),
      "src/scene/paint.js": () => ({ DARK: {}, LIGHT: {} }),
    },
  });
  if (scenes) page.document.documentElement.classList.add("scenes");
  page.document.elementsFromPoint = () => [];
  page.load(COMPONENT);
  return { ...page, button: page.byId("motion"), root: page.document.documentElement };
}

/** Puts one scene of the page on the real stage, and gives the seconds that the stage asked it to draw. */
async function withScene(options) {
  const page = open(options);
  const { Stage } = page.load("src/scene/stage.js");
  const canvas = Object.assign(page.byId("c-week"), {
    clientWidth: 300,
    clientHeight: 200,
    width: 0,
    height: 0,
    getContext: () => ({ clearRect() {}, drawImage() {} }),
  });
  const drawn = [];
  const stage = new Stage(canvas, {
    unit: () => 100,
    still: 7.5,
    act: () => (second) => drawn.push(second),
  });
  const built = stage.build();
  await page.settled();
  page.wait(0);
  await built;
  page.arrive(canvas);
  page.wait(1000);
  return { ...page, drawn, canvas };
}

test("the pause button waits hidden in the build and has a name in each state", () => {
  const { byId } = openPage(html);
  const button = byId("motion");
  assert.equal(button.hidden, true);
  assert.equal(button.getAttribute("type"), "button");
  assert.equal(button.querySelector("span.pause").textContent, "Pause animations");
  assert.equal(button.querySelector("span.play").textContent, "Resume animations");
});

test("the pause button shows only when scenes can move", () => {
  assert.equal(open().button.hidden, false);
  assert.equal(open({ scenes: false }).button.hidden, true, "a browser with no scenes");
  const calm = open({ reduced: true });
  assert.equal(calm.button.hidden, true, "a person who asks for less motion");
  calm.preference.matches = false;
  calm.preference.dispatchEvent({ type: "change" });
  assert.equal(calm.button.hidden, false, "it follows a change of the preference");
});

test("the pause button stores the choice, and the next visit starts with it", () => {
  const first = open();
  assert.equal(first.root.classList.contains("paused"), false);
  first.button.click();
  assert.equal(first.root.classList.contains("paused"), true);
  assert.equal(first.stored.get("orbit_motion"), "paused");

  const next = open({ stored: { orbit_motion: "paused" } });
  assert.equal(next.root.classList.contains("paused"), true);
  assert.equal(next.load("src/scripts/page-signals.ts").motion.paused, true);
  next.button.click();
  assert.equal(next.root.classList.contains("paused"), false);
  assert.equal(next.stored.get("orbit_motion"), "playing");
  assert.equal(
    open({ stored: { orbit_motion: "playing" } }).root.classList.contains("paused"),
    false,
  );
});

test("the pause button works when the browser refuses its storage", () => {
  const page = openPage(html);
  page.document.documentElement.classList.add("scenes");
  page.document.elementsFromPoint = () => [];
  Object.defineProperty(page.window, "localStorage", {
    get() {
      throw new Error("the browser refuses storage");
    },
  });
  page.load(COMPONENT);
  page.byId("motion").click();
  assert.equal(page.document.documentElement.classList.contains("paused"), true);
});

test("a pause stops the clock of the scenes, and a resume goes on from the same picture", async () => {
  const { drawn, button, wait } = await withScene();
  assert.ok(drawn.length > 30, "a scene in view moves");
  assert.ok(drawn.at(-1) > 0.8);
  button.click();
  wait(100);
  const [pictures, last] = [drawn.length, drawn.at(-1)];
  wait(60_000);
  assert.equal(drawn.length, pictures, "a paused scene draws nothing more");
  button.click();
  wait(100);
  assert.ok(drawn.length > pictures, "the scene moves again");
  assert.ok(drawn.at(-1) - last < 0.2, "it does not jump over the time of the pause");
});

test("a visit that starts paused, or with less motion, shows one still picture of each scene", async () => {
  for (const options of [{ stored: { orbit_motion: "paused" } }, { reduced: true }]) {
    const { drawn, wait } = await withScene(options);
    wait(60_000);
    assert.ok(drawn.length >= 1, "the scene has its picture");
    assert.ok(drawn.length < 5, "and no clock draws it again");
    assert.deepEqual([...new Set(drawn)], [7.5], "the picture is the still one of the scene");
  }
});

test("a pause stops each animation of the stylesheets, and less motion removes each transition", () => {
  const hrefs = [...html.matchAll(/<link\b[^>]*rel="stylesheet"[^>]*href="([^"]+\.css)"/g)];
  const inline = [...html.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map(([, body]) => body);
  const css = [...hrefs.map(([, href]) => readFileSync(`dist${href}`, "utf8")), ...inline].join(
    "\n",
  );
  const rules = stylesheetRules(css);
  const paused = rules.find(({ declarations }) =>
    /animation-play-state:\s*paused/.test(declarations),
  );
  assert.ok(paused);
  assert.match(paused.selector, /:root\.paused \*(?:,|$)/);
  const calm = rules.find(
    ({ selector, declarations, conditions }) =>
      conditions.some((condition) => /prefers-reduced-motion:\s*reduce/.test(condition)) &&
      /^\*(?:,|$)/.test(selector) &&
      /transition:\s*none\s*!important/.test(declarations),
  );
  assert.ok(calm, "less motion removes the transitions of every element");
  for (const { selector, declarations, conditions } of rules) {
    if (!/(?:^|[;\s])animation(?:-name)?:(?!\s*none)/.test(declarations)) continue;
    assert.ok(
      conditions.some((condition) => /prefers-reduced-motion:\s*no-preference/.test(condition)),
      `${selector} moves for a person who asks for less motion`,
    );
  }
});
