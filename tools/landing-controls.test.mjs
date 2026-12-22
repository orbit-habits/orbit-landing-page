import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { stylesheetRules } from "./lib/stylesheet-rules.mjs";

const FINE_POINTER = "@media (hover: hover) and (pointer: fine)";
const REDUCED = "@media (prefers-reduced-motion: reduce)";
const files = readdirSync("src", { recursive: true })
  .filter((path) => /\.(?:astro|ts|js|css)$/.test(path))
  .map((path) => `src/${path}`);
const styles = files.flatMap((file) => {
  const source = readFileSync(file, "utf8");
  if (file.endsWith(".css")) return [[file, source]];
  return [...source.matchAll(/<style\b[^>]*>([\s\S]*?)<\/style>/g)].map(([, body]) => [file, body]);
});
const rules = styles.flatMap(([file, source]) =>
  stylesheetRules(source).map((rule) => ({ ...rule, file })),
);
/** The rules that global.css, page.css and cards.css give together to one selector. */
const declarations = (selector) =>
  rules
    .filter((rule) => rule.selector.replace(/\s+/g, " ") === selector)
    .map((rule) => rule.declarations)
    .join("\n");

test("no source file paints a primary action by scroll position", () => {
  for (const path of files)
    assert.doesNotMatch(
      readFileSync(path, "utf8"),
      /data-accent-active|data-primary-action|primary-actions/,
      path,
    );
});

test("each component keeps at most one primary pill with the accent fill", () => {
  let primaries = 0;
  for (const file of files.filter((path) => path.endsWith(".astro"))) {
    const source = readFileSync(file, "utf8");
    const pills = [...source.matchAll(/class="pill(?: ([\w ]+))?"/g)].filter(
      ([, variant = ""]) => !/\b(?:line|plain|white)\b/.test(variant),
    );
    primaries += pills.length;
    const states = file.endsWith("waitlist-confirmed.astro") ? 2 : 1;
    assert.ok(pills.length <= states, `${file} declares ${pills.length} primary pills`);
  }
  assert.ok(primaries >= 5);
});

test("a disabled pill shows no hover and no press", () => {
  const states = rules.filter(
    ({ selector, conditions }) =>
      /^\.pill\b.*:(?:hover|active)/.test(selector) && !conditions.includes(REDUCED),
  );
  assert.ok(states.length >= 8, "each kind of pill has a hover and a press");
  for (const { selector } of states)
    assert.match(selector, /^\.pill(?:\.\w+)?:not\(:disabled\):(?:hover|active)$/);
});

test("a press of an outlined, plain or white pill never flashes the accent fill", () => {
  for (const kind of ["line", "plain", "white"])
    assert.match(declarations(`.pill.${kind}:not(:disabled):active`), /background:/, kind);
});

test("the button of the waitlist waits disabled in the build and submits its form", () => {
  const source = readFileSync("src/components/Waitlist.astro", "utf8");
  const [button] = source.match(/<Text\s+as="button"[\s\S]*?\/>/);
  assert.match(button, /id="waitlist-send"/);
  assert.match(button, /type="submit"/);
  assert.match(button, /\sdisabled\s/);
});

test("reduced motion removes every control transition and the press movement", () => {
  const reduced = rules.filter(({ conditions }) => conditions.includes(REDUCED));
  const universal = reduced.find(({ selector }) => selector.includes("*::before"));
  assert.ok(universal, "one rule resets every transition under reduced motion");
  assert.deepEqual(universal.selector.split(/,\s*/), ["*", "*::before", "*::after"]);
  assert.match(universal.declarations, /transition:\s*none !important/);
  const press = reduced.find(({ selector }) => selector.includes(".pill:is(:hover, :active)"));
  assert.match(press.declarations, /transform:\s*none !important/);
});

test("every hover rule waits for a fine pointer, so a tap on a touch screen leaves no hover behind", () => {
  const outside = rules
    .filter(
      ({ selector, conditions }) =>
        /:hover\b/.test(selector) &&
        !conditions.includes(FINE_POINTER) &&
        !conditions.includes(REDUCED),
    )
    .map(({ file, selector }) => `${file}: ${selector}`);
  assert.deepEqual(outside, []);
});

test("no stylesheet names every property in a transition", () => {
  for (const file of files)
    assert.doesNotMatch(readFileSync(file, "utf8"), /transition-all|transition:\s*all\b/, file);
});

test("the list of downloads floats over the page, so its opening moves nothing", () => {
  assert.match(declarations(".panel"), /position:\s*absolute;/);
  assert.match(declarations(".downloads"), /position:\s*relative;/);
  assert.match(declarations(".downloads"), /z-index:\s*4;/);
});

test("a small Orbit face takes its colours from the ground where it stands", () => {
  const component = readFileSync("src/components/FaceSymbol.astro", "utf8");
  const swaps = [...component.matchAll(/\.replaceAll\("([^"]+)", "([^"]+)"\)/g)];
  const source = readFileSync("public/brand/orbit-mascot-small.svg", "utf8");
  const [symbol] = /<symbol id="small-16"[\s\S]*?<\/symbol>/.exec(source);
  const drawn = swaps.reduce((text, [, from, to]) => text.replaceAll(from, to), symbol);
  const inks = [...drawn.matchAll(/(?:fill|stroke)(?:="|:\s*)([^";]+)/g)].map(([, ink]) => ink);
  assert.deepEqual([...new Set(inks)].sort(), [
    "currentColor",
    "var(--color-primary)",
    "var(--under)",
  ]);
});
