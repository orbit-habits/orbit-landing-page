import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { openPage } from "./lib/mini-dom.mjs";

const html = readFileSync("dist/index.html", "utf8");
/** The spaces that Intl writes in a price are no-break spaces. */
const read = (element) => element.textContent.replace(/\s+/g, " ").trim();

function builtPricing(language, { withPlans = true, reduced = false } = {}) {
  const page = openPage(html, { cookie: `orbit_lang=${language}`, reduced });
  page.load("src/scripts/i18n.ts");
  if (withPlans) page.load("src/scripts/plans.ts");
  return {
    ...page,
    options: page.all("[data-period]"),
    price: () => read(page.byId("price")),
    bill: () => read(page.byId("bill")),
    saving: () => read(page.one('[data-t="price.saving"]')),
    speak(next) {
      while (page.document.documentElement.lang !== next) page.byId("lang").click();
    },
  };
}

const PRICES = [
  {
    language: "en",
    year: ["$0.19/day", "$69.99 billed yearly"],
    month: ["$0.33/day", "$9.99 billed monthly"],
    saving: "-41%",
    label: "Yearly, save 41%",
    free: ["Free", "For getting started.", "$0"],
  },
  {
    language: "pt-BR",
    year: ["R$ 0,55/dia", "R$ 199 cobrados por ano"],
    month: ["R$ 1,00/dia", "R$ 29,90 cobrados por mês"],
    saving: "-44%",
    label: "Anual, economize 44%",
    free: ["Grátis", "Para começar.", "R$ 0"],
  },
];

test("the built free plan follows the language toggle", () => {
  const page = builtPricing("en");
  const plan = page.byId("plan-free");
  for (const { language, free } of [...PRICES, PRICES[0]]) {
    page.speak(language);
    assert.deepEqual(
      ["h3", "p", ".price b"].map((part) => read(plan.querySelector(part))),
      free,
    );
  }
});

test("the built billing arrows wrap selection and focus, Home and End select endpoints, and Tab stays native", () => {
  const page = builtPricing("en");
  const { options, document } = page;
  assert.equal(options.length, 2);
  assert.equal(options[0].parentElement.getAttribute("role"), "radiogroup");
  assert.ok(options[0].parentElement.getAttribute("aria-label"));
  const assertChosen = (index) => {
    options.forEach((option, i) => {
      assert.equal(option.getAttribute("role"), "radio");
      assert.equal(option.getAttribute("aria-checked"), String(i === index));
      assert.equal(option.tabIndex, i === index ? 0 : -1);
    });
  };
  assertChosen(0);
  for (const key of ["ArrowRight", "ArrowLeft", "ArrowUp", "ArrowDown"]) {
    for (const [from, to] of [
      [0, 1],
      [1, 0],
    ]) {
      assert.equal(page.press(key, options[from]).defaultPrevented, true);
      assertChosen(to);
      assert.equal(document.activeElement, options[to]);
    }
  }
  page.press("End", options[0]);
  assertChosen(1);
  page.press("Home", options[1]);
  assertChosen(0);
  assert.equal(page.press("Tab", options[0]).defaultPrevented, false);
  assertChosen(0);
});

test("every built billing period shows its configured daily price and actual billed total", () => {
  const page = builtPricing("en");
  const [year, month] = page.options;
  assert.deepEqual(
    page.options.map((option) => option.dataset.period),
    ["year", "month"],
  );
  assert.equal(year.querySelectorAll('[data-t="price.saving"]').length, 1);
  assert.equal(month.querySelectorAll("em").length, 0);
  for (const prices of PRICES) {
    page.speak(prices.language);
    for (const [option, period] of [
      [month, "month"],
      [year, "year"],
    ]) {
      option.click();
      page.wait(1000);
      assert.deepEqual([page.price(), page.bill()], prices[period]);
      assert.equal(page.saving(), prices.saving);
      assert.equal(year.getAttribute("aria-label"), prices.label);
    }
  }
});

test("a chosen period stays chosen when the language changes", () => {
  const page = builtPricing("en");
  page.options[1].click();
  page.wait(1000);
  page.speak("pt-BR");
  assert.deepEqual([page.price(), page.bill()], PRICES[1].month);
  assert.equal(page.options[1].getAttribute("aria-checked"), "true");
});

test("the price changes when the coin of the scene lands, and at once with less motion", () => {
  const page = builtPricing("en");
  page.options[1].click();
  page.wait(419);
  assert.equal(page.price(), PRICES[0].year[0]);
  page.wait(1);
  assert.equal(page.price(), PRICES[0].month[0]);
  const calm = builtPricing("en", { reduced: true });
  calm.options[1].click();
  calm.wait(0);
  assert.equal(calm.price(), PRICES[0].month[0]);
});

test("fast changes of the period end on the last choice", () => {
  const page = builtPricing("en");
  page.options[1].click();
  page.wait(100);
  page.options[0].click();
  page.wait(1000);
  assert.deepEqual([page.price(), page.bill()], PRICES[0].year);
});

test("the built page paints every price in the visitor's language without the script of the plans", () => {
  for (const { language, year, saving } of PRICES) {
    const page = builtPricing(language, { withPlans: false });
    assert.deepEqual([page.price(), page.bill()], year);
    assert.equal(page.saving(), saving);
  }
});
