import assert from "node:assert/strict";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { stylesheetRules } from "../../tools/lib/stylesheet-rules.mjs";

const css = readFileSync("src/styles/global.css", "utf8");
const rules = stylesheetRules(css);
function scope(selector) {
  const { declarations } = rules.find((rule) => rule.selector.split(/,\s*/).includes(selector));
  return Object.fromEntries(
    [...declarations.matchAll(/(--[\w-]+):\s*([^;]+);/g)].map(([, name, value]) => [name, value]),
  );
}
const root = scope(":root");
const dark = scope(".dark");
const light = scope(".light");
const sources = readdirSync("src", { recursive: true })
  .filter((path) => /\.(?:astro|css|ts|js)$/.test(path))
  .map((path) => [`src/${path}`, readFileSync(`src/${path}`, "utf8")]);

const channels = (hex) => hex.match(/[\da-f]{2}/gi).map((part) => parseInt(part, 16));
function luminance(hex) {
  const [r, g, b] = channels(hex).map((channel) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return r * 0.2126 + g * 0.7152 + b * 0.0722;
}
function contrast(one, other) {
  const [high, low] = [luminance(one), luminance(other)].sort((a, b) => b - a);
  return (high + 0.05) / (low + 0.05);
}

test("the landing keeps the canon of the brand fill and of the fonts", () => {
  for (const [name, value] of Object.entries({
    "--color-primary": "#c4530f",
    "--color-primary-hover": "#b74e12",
    "--color-primary-pressed": "#a24716",
    "--primary-rgb": "196, 83, 15",
  }))
    assert.equal(root[name], value, name);
  const fonts = readFileSync(new URL("./fonts.css", import.meta.url), "utf8");
  for (const [name, family, file] of [
    ["--ui", "Geist", "geist-latin"],
    ["--display", "Space Grotesk", "space-grotesk-latin"],
    ["--mono", "Geist Mono", "geist-mono-latin"],
  ]) {
    assert.ok(root[name].startsWith(`"${family}", "${family} Fallback",`), name);
    assert.match(
      fonts,
      new RegExp(
        `font-family: "${family}";\\s+src: url\\("\\.\\./assets/fonts/${file}\\.woff2"\\)`,
      ),
    );
    assert.ok(fonts.includes(`font-family: "${family} Fallback";`), name);
  }
});

test("the dark sections and the phones take the dark tokens, and the light sections the light ones", () => {
  assert.deepEqual(dark, {
    "--bg": "#09090b",
    "--under": "#09090b",
    "--c1": "#131315",
    "--field": "#171719",
    "--well": "#1c1c1e",
    "--raise": "#262628",
    "--line": "rgba(255, 255, 255, 0.08)",
    "--line2": "rgba(255, 255, 255, 0.16)",
    "--edge": "#6e6e72",
    "--fg": "#f4f4f6",
    "--fg2": "#c9c9cc",
    "--fg3": "#8f8f93",
    "--none": "#8b8b8e",
    "--accent": "#ed773e",
    "--pick": "rgba(var(--primary-rgb), 0.32)",
    "--hover": "#28282a",
  });
  assert.deepEqual(light, {
    "--bg": "#fafafa",
    "--under": "#fafafa",
    "--c1": "#ffffff",
    "--field": "#ffffff",
    "--well": "#f0f0f1",
    "--raise": "#ffffff",
    "--line": "rgba(9, 9, 11, 0.08)",
    "--line2": "rgba(9, 9, 11, 0.16)",
    "--edge": "#89898d",
    "--fg": "#1a1a1d",
    "--fg2": "#424247",
    "--fg3": "#68686d",
    "--none": "#7e7e82",
    "--accent": "var(--color-primary)",
    "--pick": "rgba(var(--primary-rgb), 0.18)",
    "--hover": "#e4e4e4",
  });
  assert.deepEqual(scope(".device"), dark);
  const declared = (selector) =>
    rules
      .filter((rule) => rule.selector.split(/,\s*/).includes(selector))
      .map((rule) => rule.declarations);
  assert.match(declared(".dark").join(), /color-scheme:\s*only dark/);
  assert.match(declared(".light").join(), /color-scheme:\s*only light/);
  assert.match(declared("html").join(), /color-scheme:\s*dark only/);
  assert.match(declared("html").join(), /background:\s*#09090b/);
});

test("the text of each ground keeps AA contrast on every surface that holds text", () => {
  for (const [name, tokens] of Object.entries({ dark, light })) {
    for (const surface of ["--bg", "--c1", "--field", "--well"]) {
      for (const text of ["--fg", "--fg2", "--fg3"]) {
        const ratio = contrast(tokens[text], tokens[surface]);
        assert.ok(ratio >= 4.5, `${name} ${text} on ${surface}: ${ratio.toFixed(2)}:1`);
      }
      const ratio = contrast(tokens["--edge"], tokens[surface]);
      if (["--bg", "--field"].includes(surface))
        assert.ok(ratio >= 3, `${name} the edge of a control on ${surface}: ${ratio.toFixed(2)}:1`);
    }
  }
  for (const [accent, ground] of [
    [dark["--accent"], dark["--bg"]],
    [root["--color-primary"], light["--bg"]],
  ])
    assert.ok(contrast(accent, ground) >= 3, "the second line of a title is large text");
});

test("primary labels keep AA contrast in rest, hover and pressed states", () => {
  const page = stylesheetRules(readFileSync("src/styles/page.css", "utf8"));
  const pill = page.find(({ selector }) => selector === ".pill").declarations;
  assert.match(pill, /background:\s*var\(--color-primary\)/);
  assert.match(pill, /(?:^|\s)color:\s*#fff;/);
  for (const name of ["--color-primary", "--color-primary-hover", "--color-primary-pressed"]) {
    const ratio = contrast("#ffffff", root[name]);
    assert.ok(ratio >= 4.5, `${name}: ${ratio.toFixed(2)}:1`);
  }
});

test("all shipping sources are free of retired decoration tokens", () => {
  const retired = ["gradient" + "-header", "primary" + "-glow"];
  for (const [path, source] of sources)
    for (const name of retired) assert.ok(!source.includes(name), `${path}: ${name}`);
});

test("every token that the site reads is one that the site defines", () => {
  const fonts = readFileSync("astro.config.mjs", "utf8");
  const defined = new Set([...fonts.matchAll(/"(--font-[\w-]+)"/g)].map(([, name]) => name));
  for (const [, source] of sources)
    for (const [, name] of source.matchAll(/["'\s;{](--[\w-]+)["']?\s*[:,]/g)) defined.add(name);
  const missing = sources.flatMap(([path, source]) =>
    [...source.matchAll(/var\(\s*(--[\w-]+)\s*\)/g)]
      .filter(([, name]) => !defined.has(name))
      .map(([, name]) => `${path}: ${name}`),
  );
  assert.deepEqual(missing, []);
});

const CANON = {
  "--bg": "--bg",
  "--c1": "--bg-card",
  "--field": "--bg-field",
  "--well": "--bg-well",
  "--raise": "--bg-elev-2",
  "--line": "--hairline",
  "--line2": "--hairline-strong",
  "--edge": "--border-control",
  "--fg": "--fg-1",
  "--fg2": "--fg-2",
  "--fg3": "--fg-3",
  "--none": "--track-empty",
};

test("every value matches DESIGN.md when the app repository sits beside this one", (t) => {
  const path = "../orbit-ui-mobile/DESIGN.md";
  if (!existsSync(path)) return t.skip("DESIGN.md is not beside this repository");
  const design = readFileSync(path, "utf8");
  for (const [heading, tokens] of [
    ["### Dark mode", dark],
    ["### Light mode", light],
  ]) {
    const [, block] = design.slice(design.indexOf(heading)).split("```");
    const listed = new Map(
      [...block.matchAll(/(--[\w-]+)\s+(#[0-9A-Fa-f]{6}\b|rgba\([^)]*\))/g)].map((m) => [
        m[1],
        m[2],
      ]),
    );
    assert.ok(listed.size > 20, `${heading} was parsed`);
    const solid = (value) => {
      if (value.startsWith("#")) return channels(value);
      const [r, g, b, alpha] = value.match(/[\d.]+/g).map(Number);
      return [r, g, b].map((part, i) => part * alpha + channels(tokens["--bg"])[i] * (1 - alpha));
    };
    for (const [own, canon] of Object.entries(CANON)) {
      const source = listed.get(canon);
      assert.ok(source, `${canon} is listed under ${heading}`);
      solid(tokens[own]).forEach((part, i) =>
        assert.ok(
          Math.abs(part - solid(source)[i]) <= 1,
          `${heading} ${own} ${tokens[own]} is not ${canon} ${source}`,
        ),
      );
    }
  }
});
