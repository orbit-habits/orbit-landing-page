import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import test from "node:test";
import { parse } from "@astrojs/compiler";
import ts from "typescript";
import vm from "node:vm";
import { stylesheetRules } from "../../tools/lib/stylesheet-rules.mjs";

const source = (name) => readFileSync(`src/components/${name}.astro`, "utf8");
const attributes = (node) =>
  Object.fromEntries((node.attributes ?? []).map(({ name, value }) => [name, value]));
const descendants = (node) => [node, ...(node.children ?? []).flatMap(descendants)];
const hero = (await parse(source("Hero"))).ast;
const css = readFileSync("src/styles/landing.css", "utf8");
const normalizeSelector = (value) => value.replace(/\s+/g, " ").trim();
const rules = (selector) =>
  [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)]
    .filter(
      ([, selectors]) =>
        normalizeSelector(selectors) === selector ||
        selectors.split(",").some((s) => normalizeSelector(s) === selector),
    )
    .map(([, , declarations]) => declarations);
const hasClass = (node, name) => (attributes(node).class ?? "").split(/\s+/).includes(name);
const slides = descendants(hero).filter((node) => hasClass(node, "phone-slide"));
const phones = descendants(hero).filter((node) => hasClass(node, "hero-phone"));

test("the fixed phone screen contains size, layout, paint and style", () => {
  assert.equal(declarations(rules(".phone-screen").join("\n")).contain, "strict");
});

test("stretched phone slides contain layout, paint and style without intrinsic size containment", () => {
  assert.equal(declarations(rules(".phone-slide").join("\n")).contain, "layout paint style");
});

test("every phone screen shares the status, 56px app header and 16px content inset", async () => {
  const screens = descendants(hero).filter((node) => hasClass(node, "phone-screen"));
  assert.equal(screens.length, 3, "the whole app shares one scaled screen");
  for (const device of screens) {
    assert.deepEqual(
      device.children
        .filter((node) => node.name)
        .slice(0, 2)
        .map((node) => (node.name === "PhoneStatus" ? node.name : attributes(node).class)),
      ["PhoneStatus", "phone-body"],
    );
  }
  assert.ok(existsSync("src/components/PhoneHeader.astro"), "one header owns phone spacing");
  assert.match(source("PhoneHeader"), /<header class="phone-app-header">/);
  const header = rules(".phone-app-header");
  assert.equal(header.length, 1, "no width-specific header spacing");
  assert.match(header[0], /min-block-size:\s*56px;/);
  assert.match(header[0], /flex-shrink:\s*0;/);
  assert.match(header[0], /align-items:\s*center;/);
  assert.match(header[0], /gap:\s*12px;/);
  assert.match(header[0], /padding-inline:\s*16px;/);
  assert.match(rules(".phone-content").join("\n"), /padding-block-start:\s*16px;/);
  assert.equal(slides.length, 3);
  for (const slide of slides) {
    const children = slide.children.filter((node) => node.name);
    assert.equal(children[0]?.name, "PhoneHeader");
    assert.ok(hasClass(children[1], "phone-content"));
  }
});

test("one vector layout draws the whole phone at 390 by 845 logical pixels", () => {
  const screens = descendants(hero).filter((node) => hasClass(node, "device-screen"));
  assert.equal(screens.length, 3);
  for (const screen of screens) {
    assert.deepEqual(
      screen.children.filter((node) => node.name).map((node) => attributes(node).class),
      ["phone-screen"],
    );
  }
  const layout = rules(".phone-screen");
  assert.equal(layout.length, 1);
  assert.match(layout[0], /inline-size:\s*390px;/);
  assert.match(layout[0], /block-size:\s*845px;/);
  assert.match(layout[0], /transform:\s*scale\(var\(--phone-scale\)\);/);
  assert.match(layout[0], /transform-origin:\s*top left;/);
  assert.equal((css.match(/transform:\s*scale\(var\(--phone-scale\)\)/g) ?? []).length, 1);
  assert.match(source("Hero"), /import "\.\.\/scripts\/phone-screen"/);
});

test("screen fitting follows fractional inner width and caps its scale at one", () => {
  assert.ok(existsSync("src/scripts/phone-screen.ts"));
  for (const width of [
    180, 180.3076923077, 259.6923076923, 243.0769230769, 262.4615384615, 322, 400,
  ]) {
    let resized;
    const properties = new Map();
    const screen = {
      style: { setProperty: (name, value) => properties.set(name, value) },
      querySelector: () => ({ offsetWidth: 390 }),
      getBoundingClientRect: () => ({ width }),
    };
    vm.runInNewContext(
      ts.transpileModule(readFileSync("src/scripts/phone-screen.ts", "utf8"), {
        compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
      }).outputText,
      {
        exports: {},
        document: { querySelectorAll: () => [screen] },
        ResizeObserver: class {
          constructor(fn) {
            resized = fn;
          }
          observe(target) {
            assert.equal(target, screen);
          }
        },
      },
    );
    assert.equal(Number(properties.get("--phone-scale")), Math.min(1, width / 390));
    resized([{ contentRect: { width: 200.5 } }]);
    assert.equal(Number(properties.get("--phone-scale")), 200.5 / 390);
    resized([{ contentRect: { width: 0 } }]);
    assert.equal(Number(properties.get("--phone-scale")), 200.5 / 390);
  }
});

const declarations = (body) =>
  Object.fromEntries(
    [...body.matchAll(/([\w-]+):\s*([^;]+);/g)].map(([, key, value]) => [key, value]),
  );
const viewports = [
  [320, 568],
  [390, 844],
  [844, 390],
  [568, 320],
  [360, 740],
  [360, 780],
  [412, 915],
  [768, 720],
  [768, 1024],
  [1100, 762],
  [1280, 720],
  [1352, 900],
  [1440, 900],
  [1920, 1080],
];
const minimumScale = 24 / 52;
const stageAncestry = [".landing-shell", ".hero-stage"];
const stageRules = stylesheetRules(css).filter(({ selector }) => stageAncestry.includes(selector));
const matchesViewport = (conditions, width, height) =>
  conditions.every((condition) =>
    [
      ...condition.matchAll(/\((min-|max-)?(width|height)\s*(<=|>=|<|>|:)\s*([\d.]+)(px|rem)\)/g),
    ].every(([, bound, axis, operator, amount, unit]) => {
      const comparison = operator === ":" ? (bound === "max-" ? "<=" : ">=") : operator;
      const boundary = Number(amount) * (unit === "rem" ? 16 : 1);
      return vm.runInNewContext(`${axis === "width" ? width : height} ${comparison} ${boundary}`);
    }),
  );
const viewportScale = (width, height) => {
  const properties = Object.assign(
    {},
    ...stageRules
      .filter(({ conditions }) => matchesViewport(conditions, width, height))
      .sort((a, b) => stageAncestry.indexOf(a.selector) - stageAncestry.indexOf(b.selector))
      .map((rule) => declarations(rule.declarations)),
  );
  const resolve = (value) =>
    value.replace(/var\((--[\w-]+)\)/g, (_, name) => `(${resolve(properties[name])})`);
  const device = vm.runInNewContext(
    resolve(properties["--hero-device-width"])
      .replace(/env\(safe-area-inset-top\)/g, "0px")
      .replace(/\bcalc\(/g, "(")
      .replace(/\b(min|max)\(/g, "Math.$1(")
      .replace(/([\d.]+)svh/g, (_, value) => String((Number(value) * height) / 100))
      .replace(/([\d.]+)vw/g, (_, value) => String((Number(value) * width) / 100))
      .replace(/px\b/g, ""),
  );
  return (device - 8) / 390;
};

for (const [width, height] of viewports) {
  for (const locale of ["en", "pt"]) {
    test(`${locale} ${width}x${height} keeps the phone scale above the smallest bounded target floor`, () => {
      assert.ok(viewportScale(width, height) >= minimumScale - 1e-8);
    });
  }
}

for (const [width, height, expected] of [
  [1440, 900, 0.8362919132149901],
  [1100, 762, 0.6729783037475345],
  [412, 915, 0.8717948717948718],
  [390, 844, 0.7889546351084812],
  [320, 568, 0.46232741617357],
]) {
  test(`${width}x${height} retains the original phone scale`, () => {
    near(viewportScale(width, height), expected, "unchanged phone scale");
  });
}

const near = (actual, expected, message) =>
  assert.ok(Math.abs(actual - expected) < 1e-8, `${message}: ${actual} vs ${expected}`);
test("phone spacing keeps only the declarations that render", () => {
  for (const [selector, property, expected] of [[".device-status", "min-block-size", "54px"]]) {
    const declarations = rules(selector).join("\n");
    const values = [
      ...declarations.matchAll(new RegExp(`(?:^|;)\\s*${property}:\\s*([^;]+);`, "g")),
    ];
    assert.deepEqual(
      values.map(([, value]) => value),
      [expected],
    );
    if (property === "padding") assert.doesNotMatch(declarations, /padding-(?:inline|block):/);
  }
});

test("the hero draws three phones side by side: Hoje, the Orbit conversation and Calendário", () => {
  assert.deepEqual(
    phones.map((node) => attributes(node).class),
    ["hero-phone hero-phone-left", "hero-phone hero-phone-center", "hero-phone hero-phone-right"],
  );
  const [left, center, right] = phones.map(descendants);
  assert.ok(left.some((node) => attributes(node)["data-clock"] === "today"));
  assert.ok(center.some((node) => node.name === "AiBlock" && attributes(node).kind === "metrics"));
  assert.ok(
    right.some((node) => node.name === "OrbitProduct" && attributes(node).kind === "calendar"),
  );
  assert.doesNotMatch(
    source("Hero"),
    /data-phone-carousel|data-phone-slide|hero-pager|hero-products|data-hero-float|data-hero-column|device-speaker|InertCopy|OrbitDemo|ProductCard/,
  );
});

test("Hoje fills the screen with one Orbit line and five mixed-state static habit rows", () => {
  const nodes = descendants(phones[0]);
  const rows = nodes.filter((node) => node.name === "HabitRow");
  assert.equal(rows.length, 5);
  assert.ok(rows.every((node) => Object.hasOwn(attributes(node), "static")));
  assert.ok(rows.some((node) => attributes(node).timing === "done"));
  assert.ok(rows.some((node) => attributes(node).timing === "todo"));
  assert.ok(rows.some((node) => attributes(node).time));
  assert.ok(rows.some((node) => attributes(node).days));
  assert.equal(nodes.filter((node) => node.name === "OrbitMascot").length, 1);
  assert.equal(nodes.filter((node) => node.name === "ChevronLeft").length, 1);
  assert.equal(nodes.filter((node) => node.name === "ChevronRight").length, 1);
  assert.match(rules(".phone-today-habits").join("\n"), /flex:\s*1;/);
  assert.match(
    rules(".phone-today-habits").join("\n"),
    /grid-template-rows:\s*repeat\(5, minmax\(64px, 1fr\)\);/,
  );
});

test("the centre phone answers one request with the metrics block, no prose line and a static composer", () => {
  const nodes = descendants(phones[1]);
  const requests = nodes.filter((node) => hasClass(node, "chat-request"));
  assert.equal(requests.length, 1);
  assert.equal(nodes.filter((node) => node.name === "AiBlock").length, 1);
  assert.ok(!nodes.some((node) => hasClass(node, "demo-message")));
  const composer = nodes.find((node) => hasClass(node, "chat-composer"));
  assert.ok(composer, "the composer sits at the bottom");
  assert.ok(!descendants(composer).some((node) => ["input", "form", "button"].includes(node.name)));
  assert.ok(nodes.every((node) => !Object.hasOwn(attributes(node), "aria-live")));
});

test("the request of the centre phone reads the same in both languages as its key", () => {
  const copy = {};
  vm.runInNewContext(
    ts.transpileModule(readFileSync("src/i18n/translations.ts", "utf8"), {
      compilerOptions: { module: ts.ModuleKind.CommonJS },
    }).outputText,
    { exports: copy },
  );
  assert.equal(copy.landingCopy.en["hero.week.request"], "How did my week go?");
  assert.equal(copy.landingCopy["pt-BR"]["hero.week.request"], "Como foi minha semana?");
  const request = descendants(phones[1]).find((node) => node.name === "Copy");
  assert.equal(attributes(request).name, "hero.week.request");
});

test("each hero screen takes the light scope and the frame stays on the dark tokens", () => {
  const screens = descendants(hero).filter((node) => hasClass(node, "device-screen"));
  assert.ok(screens.every((node) => hasClass(node, "phone-light")));
  const frames = descendants(hero).filter((node) => hasClass(node, "hero-device"));
  assert.ok(frames.every((node) => !hasClass(node, "phone-light")));
  assert.match(readFileSync("src/styles/global.css", "utf8"), /html\s*\{\s*color-scheme:\s*dark;/);
});

test("the fan puts the centre phone in front and tilts the side phones away behind it", () => {
  assert.match(rules(".hero-phone-center").join("\n"), /z-index:\s*2;/);
  for (const selector of [".hero-phone-left", ".hero-phone-right"])
    assert.doesNotMatch(rules(selector).join("\n"), /z-index:/);
  assert.match(rules(".hero-phone-left").join("\n"), /rotate:\s*-8deg;/);
  assert.match(rules(".hero-phone-right").join("\n"), /(?<![-\d])rotate:\s*8deg;/);
  assert.match(rules(".hero-phone").join("\n"), /transform-origin:\s*50% 100%;/);
  assert.match(
    rules(".hero-stage").join("\n"),
    /--hero-side-width:\s*calc\(var\(--hero-device-width\) \* 0\.84\);/,
  );
  assert.match(rules(".landing-shell").join("\n"), /overflow:\s*clip;/);
});

test("all three phones stay visible and inside the viewport from 1440 to 320 pixels", () => {
  for (const [width, height] of [
    [1440, 900],
    [1024, 768],
    [768, 1024],
    [375, 812],
    [320, 568],
  ]) {
    const center = viewportScale(width, height) * 390 + 8;
    const side = center * 0.84;
    const reach = Math.min(center * 0.78, (width - side) / 2 - 8);
    assert.ok(reach + side / 2 <= width / 2 - 8 + 1e-8, `${width}: the side phone stays inside`);
    assert.ok(
      reach + side / 2 - center / 2 >= 16,
      `${width}: the side phone shows past the centre`,
    );
  }
});

test("the hero phone frame draws no island, notch, sensor cutout or side button", () => {
  assert.doesNotMatch(source("Hero") + css, /device-speaker|notch|island|sensor|side-button/);
  assert.equal(rules(".hero-device::before").length + rules(".hero-device::after").length, 0);
  assert.equal(rules(".hero-phone::before").length + rules(".hero-phone::after").length, 0);
});

test("the hero phones never float, tilt toward the pointer or run a frame loop", () => {
  assert.doesNotMatch(source("Hero"), /data-hero-float|hero-float/);
  assert.ok(!existsSync("src/scripts/hero-float.ts"));
  assert.ok(!existsSync("src/scripts/hero-carousel.ts"));
  assert.doesNotMatch(css, /\.hero-phone[^{]*\{[^}]*(?:animation|perspective)/);
});
