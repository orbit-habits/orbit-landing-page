import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { moduleLoader } from "../../tools/lib/mini-dom.mjs";
import { stylesheetRules } from "../../tools/lib/stylesheet-rules.mjs";

const read = (name) => stylesheetRules(readFileSync(`src/styles/${name}.css`, "utf8"));
const rules = [...read("global"), ...read("page"), ...read("cards")];
const { translations } = moduleLoader({})("src/i18n/translations.ts");

function styleAt(selector, width) {
  const applies = (condition) => {
    const bounds = [...condition.matchAll(/\((max|min)-width:\s*(\d+)px\)/g)];
    if (!bounds.length) return false;
    return bounds.every(([, side, value]) => (side === "max" ? width <= +value : width >= +value));
  };
  const style = {};
  for (const rule of rules) {
    if (!rule.selector.split(/,\s*/).includes(selector) || !rule.conditions.every(applies))
      continue;
    for (const [, property, value] of rule.declarations.matchAll(/([\w-]+):\s*([^;]+);/g))
      style[property] = value.trim();
  }
  return style;
}
const pixels = (value) => Number(/^(-?[\d.]+)px$/.exec(value)?.[1]);
const WIDTHS = [320, 375, 390, 412, 768, 1024, 1280, 1440];

test("each control keeps a target of at least 44px at every width", () => {
  const heights = {
    ".pill": 44,
    ".pill.plain": 44,
    "#consent .pill": 44,
    ".quiet": 44,
    ".logo": 44,
    "#top nav a": 44,
    "#downloads-list a": 44,
    ".switch button": 44,
    input: 44,
    summary: 44,
    ".foot nav a": 44,
    ".foot nav button": 44,
    "button.turn": 44,
  };
  for (const width of WIDTHS) {
    for (const [selector, least] of Object.entries(heights))
      assert.ok(pixels(styleAt(selector, width)["min-height"]) >= least, `${selector} at ${width}`);
    for (const selector of ["#burger", ".say button", "#motion"]) {
      const source =
        selector === "#motion" ? readFileSync("src/scene/PauseMotion.astro", "utf8") : "";
      const style =
        selector === "#motion"
          ? {
              width: source.match(/\swidth:\s*(\d+px)/)[1],
              height: source.match(/\sheight:\s*(\d+px)/)[1],
            }
          : styleAt(selector, width);
      assert.ok(pixels(style.width) >= 44 && pixels(style.height) >= 44, `${selector} at ${width}`);
    }
  }
  assert.match(styleAt("button.day", 320)["min-height"], /^max\(2\.75em, 44px\)$/);
  assert.equal(styleAt("button.turn", 320)["min-width"], "44px");
  for (const selector of [".legal a", "details a", "#consent a"])
    assert.ok(pixels(styleAt(selector, 320)["padding-block"]) >= 11, `${selector} inside its line`);
});

test("the seven days and the seven bars share their row at narrow widths and never wrap", () => {
  for (const selector of [".days", ".grid", ".bars"]) {
    const own = rules.filter((rule) => rule.selector.split(/,\s*/).includes(selector));
    assert.ok(own.length, selector);
    for (const { declarations } of own) {
      const columns = declarations.match(/grid-template-columns:\s*([^;]+);/)?.[1];
      if (columns) assert.equal(columns, "repeat(7, minmax(0, 1fr))", selector);
      assert.doesNotMatch(declarations, /flex-wrap|(?:^|\s)gap:\s*[1-9]/, selector);
    }
  }
  for (const selector of ["button.day", "button.bar", ".day", ".bar"])
    assert.equal(styleAt(selector, 320)["min-width"], undefined, `${selector} can shrink`);
  assert.equal(styleAt("*", 320)["min-width"], "0");
});

test("each bar fills its column to press it, and a day with nothing done keeps a stub", () => {
  assert.equal(styleAt(".bar", 320).height, "100%");
  assert.ok(Number.parseFloat(styleAt(".bar i", 320)["min-height"]) > 0);
});

test("names keep their whole words on every surface", () => {
  for (const { selector, declarations } of rules)
    assert.doesNotMatch(
      declarations,
      /word-break:\s*break-all|overflow-wrap:\s*(?:anywhere|break-word)/,
      selector,
    );
});

test("the page never scrolls sideways, and a card has no scroller of its own", () => {
  assert.equal(styleAt("body", 320)["overflow-x"], "clip");
  assert.equal(styleAt(".shot", 320).overflow, "hidden");
  for (const { selector, declarations } of rules)
    assert.doesNotMatch(declarations, /overflow(?:-[xy])?:\s*(?:auto|scroll)/, selector);
});

test("each section leaves the room of the fixed header above its title", () => {
  const header = styleAt("#top", 1440);
  const covered = pixels(header.top) + pixels(header["min-height"]);
  assert.ok(covered > 0);
  const [, least] = styleAt(".shot", 1440).padding.match(/^clamp\((\d+)px,/);
  assert.ok(Number(least) >= covered, `${least}px of room for a header of ${covered}px`);
});

const LETTER_WIDTHS = [
  [0.3, "' .,!iíjlIÍ|()"],
  [0.42, ":;r-1ft"],
  [0.56, "/7syz"],
  [0.6, "aceváàâãçéêTZhnouóôõúFLY"],
  [0.66, "69bdgkpqxEJÉ2348X5KPS"],
  [0.72, "0ABRUVÀÁÚCDGH"],
  [0.76, "NOQÓ"],
  [0.98, "%wmM@W"],
];

function labelCeiling(label, fontSize) {
  const advance = (character) => {
    const width = LETTER_WIDTHS.find(([, letters]) => letters.includes(character))?.[0];
    assert.ok(width, `the letter "${character}" of "${label}" has no width`);
    return width;
  };
  return [...label].reduce((width, character) => width + advance(character), 0) * fontSize;
}

test("each action fits on one line of the narrowest screen in both languages", () => {
  const hero = readFileSync("src/components/Hero.astro", "utf8");
  const marks = [
    ...hero.matchAll(/system: "([\w-]+)", mark: (?:"(\w+)"|undefined), name: ([^}]+) \}/g),
  ];
  assert.deepEqual(
    marks.map(([, system]) => system),
    ["mac", "mac-unreported", "windows", "android", "iphone"],
  );
  const markSize = Number(
    /\swidth="(\d+)"/.exec(readFileSync("src/components/PlatformMark.astro", "utf8"))[1],
  );
  const labels = marks.flatMap(([, , mark, names]) =>
    [...names.matchAll(/"([^"]+)"/g)].map(([, key]) => [key, mark ? markSize + 9 : 0, ".pill"]),
  );
  labels.push(
    ["download.label", 0, ".pill"],
    ["header.cta", 0, ".pill"],
    ["header.cta", 0, ".pill.big"],
  );
  labels.push(
    ["action.start", 0, ".pill"],
    ["pricing.pro.cta", 0, ".pill"],
    ["ios.button", 0, ".pill"],
  );
  labels.push(["notFound.cta", 0, ".pill.big"], ["waitlistConfirmed.retry", 0, ".pill.big"]);
  assert.equal(styleAt(".pill", 320)["white-space"], "nowrap");
  assert.equal(
    styleAt(".actions", 320)["flex-wrap"],
    "wrap",
    "two actions stack when they need to",
  );
  for (const language of ["en", "pt-BR"]) {
    for (const [key, mark, selector] of labels) {
      const style = { ...styleAt(".pill", 320), ...styleAt(selector, 320) };
      const inset = pixels(style["padding-inline"] ?? style.padding.split(" ")[1]);
      const needed =
        labelCeiling(translations[language][key], pixels(style["font-size"])) + mark + 2 * inset;
      assert.ok(needed <= 320, `${language} ${key} needs ${Math.ceil(needed)}px`);
    }
  }
});

test("the questions use the native disclosure, one open at a time, and the row never changes size", () => {
  const source = readFileSync("src/components/Questions.astro", "utf8");
  assert.match(source, /<details name="questions"/);
  assert.match(source, /<Text as="summary"/);
  for (const { selector, declarations } of rules)
    if (/details\[open\]/.test(selector))
      assert.doesNotMatch(declarations, /min-height|padding|font|border/, selector);
});

test("Orbit marks mirror the canonical mascot sources and the lockup", () => {
  for (const [name, expected] of [
    ["orbit-mascot", "-210 -150 420 300"],
    ["orbit-mascot-feliz", "-210 -150 420 300"],
    ["orbit-mascot-small", "0 0 24 18"],
  ]) {
    const asset = readFileSync(`public/brand/${name}.svg`, "utf8");
    assert.equal(asset.match(/viewBox="([^"]+)"/)[1], expected);
  }
  const logo = readFileSync("src/components/Logo.astro", "utf8");
  assert.match(logo, /orbit-lockup\.svg\?raw/);
  assert.doesNotMatch(logo, /viewBox=/);
  for (const component of ["Header", "Footer"])
    assert.match(readFileSync(`src/components/${component}.astro`, "utf8"), /<Logo\b/);
  assert.match(
    readFileSync("src/components/FaceSymbol.astro", "utf8"),
    /public\/brand\/orbit-mascot-small\.svg\?raw/,
  );
});
