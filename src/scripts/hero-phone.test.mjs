import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { documentFrom, moduleLoader } from "../../tools/lib/mini-dom.mjs";
import { stylesheetRules } from "../../tools/lib/stylesheet-rules.mjs";

const css = ["page", "cards"]
  .map((name) => readFileSync(`src/styles/${name}.css`, "utf8"))
  .join("\n");
const rules = stylesheetRules(css);
const declarations = (selector) =>
  rules
    .filter((rule) => rule.selector.split(/,\s*/).includes(selector) && !rule.conditions.length)
    .map((rule) => rule.declarations)
    .join("\n");

function phones(language = "en") {
  const load = moduleLoader({ Intl });
  load("src/scripts/text.ts").page.lang = language;
  const { firstMarkup } = load("src/scripts/cards-markup.ts");
  const { body } = documentFrom(firstMarkup.phones());
  return body.children;
}

test("the hero draws three phones side by side: today, the Orbit conversation and the calendar", () => {
  for (const [language, today, calendar] of [
    ["en", "Today", "Calendar"],
    ["pt-BR", "Hoje", "Calendário"],
  ]) {
    const drawn = phones(language);
    assert.deepEqual(
      drawn.map((phone) => phone.getAttribute("class")),
      ["device one", "device two", "device three"],
    );
    const heads = drawn.map((phone) => phone.querySelector(".phone-head"));
    assert.equal(heads[0].querySelector("b").textContent, today);
    assert.equal(heads[1].querySelector("b").textContent, "Orbit");
    assert.equal(heads[1].querySelector("b").getAttribute("translate"), "no");
    assert.equal(heads[2].querySelector("b").textContent, calendar);
    assert.ok(drawn[2].querySelectorAll(".day").length >= 28, "a whole month");
  }
});

test("every phone has its status row and a home indicator, and draws no notch or side button", () => {
  for (const phone of phones()) {
    assert.equal(phone.querySelectorAll(".status").length, 1);
    assert.match(phone.querySelector(".status").textContent, /^9:41/);
    assert.equal(phone.querySelectorAll(".home").length, 1);
  }
  assert.doesNotMatch(css, /notch|island|sensor|side-button/);
  assert.equal(declarations(".device::before") + declarations(".device::after"), "");
});

test("today fills the screen with one Orbit line and five mixed-state static habit rows", () => {
  const [today] = phones();
  const rows = today.querySelectorAll(".habit");
  assert.equal(rows.length, 5);
  assert.equal(rows.filter((row) => row.classList.contains("done")).length, 2);
  assert.deepEqual(
    rows.map((row) => row.querySelector("small").textContent),
    ["08:00", "Done", "18:00", "To do", "7 days"],
  );
  assert.equal(today.querySelectorAll(".tip").length, 1);
  assert.equal(today.querySelectorAll('use[href="#face"]').length, 1);
  assert.equal(today.querySelector(".pager").querySelectorAll("svg").length, 2);
  assert.match(declarations(".habit"), /(?:^|\s)flex:\s*1;/);
});

test("the centre phone answers one request with the metrics block, no prose line and a static composer", () => {
  for (const [language, request] of [
    ["en", "How did my week go?"],
    ["pt-BR", "Como foi minha semana?"],
  ]) {
    const [, centre] = phones(language);
    const asked = centre.querySelectorAll(".ask");
    assert.deepEqual(
      asked.map((line) => line.textContent),
      [request],
    );
    const body = centre.querySelector(".phone-body").children;
    assert.equal(body.length, 2, "the request and its answer");
    assert.equal(body[1].querySelectorAll(".bar").length, 7);
    assert.equal(centre.querySelectorAll(".write").length, 1);
  }
});

test("no phone holds a control, a live region or an id", () => {
  for (const language of ["en", "pt-BR"])
    for (const phone of phones(language))
      assert.equal(
        phone.querySelectorAll("a, button, input, form, [tabindex], [id], [aria-live], [role]")
          .length,
        0,
      );
});

test("the fan puts the centre phone in front and tilts the side phones away behind it", () => {
  assert.match(declarations(".phones .two"), /z-index:\s*1;/);
  for (const [selector, turn, side] of [
    [".one", "-7deg", "right"],
    [".three", "7deg", "left"],
  ]) {
    const rule = declarations(selector);
    assert.doesNotMatch(rule, /z-index:/);
    assert.ok(rule.includes(`transform: rotate(${turn});`), selector);
    assert.match(rule, /transform-origin:\s*50% 100%;/);
    assert.ok(rule.includes(`margin-${side}: calc(var(--pw) * -0.13);`), selector);
  }
  assert.match(declarations(".device"), /aspect-ratio:\s*9\/19\.5;/);
});

function widthOf(selector, width, height) {
  const [, most, screen, tall, least] = declarations(selector).match(
    /--pw:\s*min\((\d+)px, (\d+)vw, max\((\d+)svh, (\d+)px\)\)/,
  );
  return Math.min(most, (screen * width) / 100, Math.max((tall * height) / 100, least));
}

test("the centre phone fits and both side phones show past it from 1440 to 320 pixels", () => {
  for (const [width, height] of [
    [1440, 900],
    [1024, 768],
    [768, 1024],
    [390, 844],
    [375, 812],
    [320, 568],
  ]) {
    const centre = widthOf(".hero", width, height);
    assert.ok(centre <= width - 32, `${width}: the centre phone is whole`);
    for (const selector of [".one", ".three"]) {
      const side = widthOf(selector, width, height) * (1 - 0.13);
      const shown = Math.min(side, (width - centre) / 2);
      assert.ok(shown >= 16, `${width}: ${selector} shows ${shown.toFixed()} px past the centre`);
    }
  }
});

test("the text of a phone follows the width of the phone, so its layout is the same at every size", () => {
  assert.match(declarations(".device"), /font-size:\s*calc\(var\(--pw\) \* 16 \/ 390\);/);
  for (const { selector, declarations: rule } of rules)
    if (/\.(?:screen|habit|phone-|pager|status|tip)/.test(selector))
      assert.doesNotMatch(rule, /\d(?:vw|svh|vh)\b/, selector);
});
