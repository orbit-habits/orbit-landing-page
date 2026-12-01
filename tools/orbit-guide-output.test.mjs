import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { parse } from "@astrojs/compiler";
import { appStoreEntryUrl } from "../src/config/app-store.ts";
import { documentFrom, moduleLoader } from "./lib/mini-dom.mjs";

const source = readFileSync("dist/index.html", "utf8");
const { ast } = await parse(source);
const descendants = (node) => [node, ...(node.children ?? []).flatMap(descendants)];
const nodes = descendants(ast);
const attributes = (node) =>
  Object.fromEntries((node.attributes ?? []).map(({ name, value }) => [name, value]));

function guideBlink() {
  const watchers = [];
  const document = documentFrom(source);
  const load = moduleLoader({
    document,
    IntersectionObserver: class {
      targets = new Set();
      constructor(callback, options) {
        this.callback = callback;
        this.options = options;
        watchers.push(this);
      }
      observe(target) {
        this.targets.add(target);
      }
      unobserve(target) {
        this.targets.delete(target);
      }
    },
  });
  load("src/scripts/guide-blink.ts");
  return {
    watchers,
    watched: () => watchers.flatMap((watcher) => [...watcher.targets]),
    arrive(target) {
      for (const watcher of watchers) {
        if (watcher.targets.has(target)) watcher.callback([{ target, isIntersecting: true }]);
      }
    },
  };
}

test("the hero phones are inert, hidden from assistive technology and hold no control", () => {
  const fan = nodes.find((node) =>
    (attributes(node).class ?? "").split(/\s+/).includes("hero-fan"),
  );
  assert.ok(fan);
  assert.ok(Object.hasOwn(attributes(fan), "inert"));
  assert.equal(attributes(fan)["aria-hidden"], "true");
  const grid = descendants(fan).find((node) => "data-calendar-grid" in attributes(node));
  const inGrid = new Set(descendants(grid));
  for (const node of descendants(fan)) {
    const own = attributes(node);
    assert.equal(own.id, undefined);
    assert.equal(Object.hasOwn(own, "data-app-entry"), false);
    assert.equal(Object.hasOwn(own, "aria-live"), false);
    assert.ok(!["a", "input", "select", "textarea", "form"].includes(node.name), node.name);
    if (node.name === "button") assert.ok(inGrid.has(node), "a day cell is the only button");
  }
});

test("each id appears once in the built page", () => {
  const ids = nodes.map((node) => attributes(node).id).filter(Boolean);
  const duplicated = ids.filter((id, index) => ids.indexOf(id) !== index);
  assert.deepEqual(duplicated, []);
});

test("the built page holds no interactive Orbit demo", () => {
  assert.equal(
    nodes.some((node) => attributes(node).id === "orbit-demo"),
    false,
  );
  assert.equal(
    nodes.some((node) => (attributes(node).class ?? "").split(/\s+/).includes("feature-phone")),
    false,
  );
});

test("a guide Orbit blinks once when it arrives and never before", () => {
  const h = guideBlink();
  const guides = nodes.filter((node) => "data-orbit-guide" in attributes(node));
  assert.ok(
    guides.length >= (appStoreEntryUrl(process.env.PUBLIC_IOS_APP_STORE_URL) ? 4 : 5),
    "the hero and each section guide an Orbit",
  );
  const watched = h.watched();
  assert.equal(watched.length, guides.length, "each guide waits for its arrival");
  for (const guide of watched) {
    assert.equal(guide.dataset.orbitBlink, undefined, "no guide blinks before it arrives");
  }
  const [first, ...rest] = watched;
  h.arrive(first);
  assert.equal(first.dataset.orbitBlink, "", "the arriving guide starts its blink");
  for (const guide of rest) assert.equal(guide.dataset.orbitBlink, undefined);
  assert.ok(!h.watched().includes(first), "a guide blinks once and is not watched again");
});

test("the guide blink waits until the arrival has made the guide visible", () => {
  const h = guideBlink();
  const [watcher] = h.watchers.filter((entry) => entry.targets.size > 0);
  assert.equal(
    watcher.options.rootMargin,
    "0px 0px -25% 0px",
    "the band keeps the bottom quarter of the viewport out, where the arrival still holds the guide transparent",
  );
  assert.equal(watcher.options.threshold, 0.6);
});
