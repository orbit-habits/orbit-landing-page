import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { openPage } from "./lib/mini-dom.mjs";

const feminineOrbit = /(?<!\p{L})(?:a|da|na|à|pela)\s+Orbit\b/iu;
const PAGE = `<!doctype html><html lang="en"><head>
  <title data-t="meta.title"></title>
  <meta name="description" data-content="meta.description" content="">
  <script type="application/ld+json">{"@graph":[{"@type":"Organization","name":"Orbit"},{"@type":"SoftwareApplication","offers":{},"description":""}]}</script>
</head><body>
  <nav data-label="nav.label" aria-label=""></nav>
  <button id="lang" data-t="language.name" data-label="language.switch">EN</button>
  <h1 data-t="hero.title"></h1>
  <p id="caption" data-t="ask.proposed"></p>
  <input data-hint="ios.placeholder" placeholder="">
  <b data-t="price.free"></b><b data-t="price.year"></b><b data-t="price.month"></b>
  <small data-t="bill.year"></small><small data-t="bill.month"></small>
</body></html>`;

function harness({ cookie = "", language = "en-US" } = {}) {
  const page = openPage(PAGE, { cookie, language });
  const queries = [];
  const search = page.document.querySelectorAll;
  page.document.querySelectorAll = (selector) => {
    queries.push(selector);
    return search(selector);
  };
  const changes = [];
  page.window.addEventListener("orbit:language-changed", ({ type }) => changes.push(type));
  const module = page.load("src/scripts/i18n.ts");
  return {
    ...page,
    module,
    queries,
    changes,
    toggle: page.byId("lang"),
    tables: page.load("src/i18n/translations.ts").translations,
    prices: page.load("src/config/pricing.ts"),
    priceTexts: page.load("src/config/pricing-copy.ts").priceTexts,
  };
}
const { tables } = harness();

test("matching server-rendered English avoids a full-page translation scan at startup", () => {
  const h = harness();
  assert.deepEqual(h.queries, []);
  h.toggle.click();
  assert.ok(h.queries.length > 0);
  assert.equal(h.byId("caption").textContent, h.tables["pt-BR"]["ask.proposed"]);
});

test("language cookies override the browser and invalid cookies use its language", () => {
  assert.equal(harness({ cookie: "orbit_lang=pt-BR", language: "en" }).module.getLang(), "pt-BR");
  assert.equal(harness({ cookie: "orbit_lang=en", language: "pt-BR" }).module.getLang(), "en");
  assert.equal(harness({ cookie: "a=1; orbit_lang=pt-BR; b=2" }).module.getLang(), "pt-BR");
  assert.equal(
    harness({ cookie: "orbit_lang=invalid", language: "pt-PT" }).module.getLang(),
    "pt-BR",
  );
  assert.equal(harness({ language: "fr-FR" }).module.getLang(), "en");
});

test("the actual toggle switches prose, titles, placeholder, labels, metadata, prices and structured data both ways", () => {
  const h = harness();
  const { document } = h;
  for (const lang of ["en", "pt-BR", "en"]) {
    if (document.documentElement.lang !== lang) h.toggle.click();
    assert.equal(document.documentElement.lang, lang);
    const table = h.tables[lang];
    if (h.changes.length) {
      const title = h.one("h1");
      assert.equal(title.textContent, table["hero.title"].replace("|", " "));
      assert.deepEqual(
        title.children.map((line) => line.textContent),
        table["hero.title"].split("|"),
        "each line of a title stays its own line",
      );
      assert.equal(h.one("title").textContent, table["meta.title"]);
      assert.equal(h.byId("caption").textContent, table["ask.proposed"]);
      assert.equal(h.one("input").getAttribute("placeholder"), table["ios.placeholder"]);
      assert.equal(h.one("nav").getAttribute("aria-label"), table["nav.label"]);
      assert.equal(h.one("meta").getAttribute("content"), table["meta.description"]);
      assert.equal(h.toggle.getAttribute("aria-label"), table["language.switch"]);
      assert.equal(h.toggle.textContent, lang === "en" ? "EN" : "pt-BR");
      const texts = h.priceTexts(lang);
      for (const key of ["price.free", "price.year", "price.month", "bill.year", "bill.month"])
        assert.equal(h.one(`[data-t="${key}"]`).textContent, texts[key], key);
      const [organization, app] = JSON.parse(h.one("script").textContent)["@graph"];
      assert.deepEqual(organization, { "@type": "Organization", name: "Orbit" });
      assert.equal(app.offers[0].priceCurrency, lang === "en" ? "USD" : "BRL");
      assert.equal(app.description, table["meta.description"]);
    }
    assert.ok(
      h.toggle.getAttribute("data-label") &&
        table["language.switch"].includes(table["language.name"]),
      "the accessible name includes the visible language label",
    );
    assert.ok(document.cookie.startsWith(`orbit_lang=${lang};`));
    assert.match(document.cookie, /path=\/;.*SameSite=Lax; Secure/);
  }
  assert.deepEqual(h.changes, ["orbit:language-changed", "orbit:language-changed"]);
});

test("application offers keep the verified amount and billing interval", () => {
  const { prices } = harness();
  for (const [lang, amounts, currency] of [
    ["en", [0, 9.99, 69.99], "USD"],
    ["pt-BR", [0, 29.9, 199], "BRL"],
  ]) {
    const offers = prices.offersFor(lang);
    assert.deepEqual(
      Array.from(offers, (offer) => offer.price),
      amounts,
    );
    assert.ok(offers.every((offer) => offer.priceCurrency === currency));
    assert.equal(offers[1].priceSpecification.billingDuration, "P1M");
    assert.equal(offers[2].priceSpecification.billingDuration, "P1Y");
  }
});

test("both locales have the same complete keys and no retired marketing", () => {
  assert.deepEqual(Object.keys(tables), ["en", "pt-BR"]);
  assert.deepEqual(Object.keys(tables.en), Object.keys(tables["pt-BR"]));
  for (const [lang, table] of Object.entries(tables)) {
    for (const [key, value] of Object.entries(table)) {
      assert.ok(value.trim().length > 0, `${lang}: ${key}`);
      assert.doesNotMatch(value, /[\u2013\u2014!]/u, key);
      assert.doesNotMatch(
        value,
        /unlimited habits|AI memory|MCP|accountability|leaderboard|500 messages|20 AI/i,
        key,
      );
      assert.doesNotMatch(
        key,
        /mcp|proof\.|social|badge|^(?:platforms|mockup|preview|cta|security|remember)\./,
      );
    }
  }
});

test("each text keeps the same placeholders and the same number of lines in both locales", () => {
  const shape = (text) => [
    [...text.matchAll(/\{\w+\}/g)].map(([name]) => name).sort(),
    text.split("|").length,
  ];
  for (const [key, text] of Object.entries(tables.en))
    assert.deepEqual(shape(tables["pt-BR"][key]), shape(text), key);
});

test("each locale names the AI Orbit, with it in English and the masculine form in pt-BR", () => {
  for (const [key, text] of Object.entries(tables.en))
    assert.doesNotMatch(text, /\b(?:she|her|hers|herself)\b/iu, key);
  for (const [key, text] of Object.entries(tables["pt-BR"])) {
    assert.doesNotMatch(text, feminineOrbit, key);
    assert.doesNotMatch(text, /\b(?:ela|dela|nela|sozinha)\b/iu, key);
  }
});

test("allowances name AI messages, so Orbit keeps one meaning in a sentence", () => {
  assert.equal(tables.en["pricing.pro.ai"], "100 AI messages a week");
  assert.equal(tables["pt-BR"]["pricing.pro.ai"], "100 mensagens de IA por semana");
  assert.match(tables.en["faq.plans.a"], /^100 AI messages a week/);
  assert.match(tables["pt-BR"]["faq.plans.a"], /^100 mensagens de IA por semana/);
  assert.equal(tables.en["pricing.free.ai"], "5 AI messages a day");
  assert.equal(tables["pt-BR"]["pricing.free.ai"], "5 mensagens de IA por dia");
});

test("every key that the source reads exists in both tables", () => {
  const known = {
    en: { ...tables.en, ...harness().priceTexts("en") },
    "pt-BR": { ...tables["pt-BR"], ...harness().priceTexts("pt-BR") },
  };
  assert.deepEqual(Object.keys(known.en), Object.keys(known["pt-BR"]));
  const files = readdirSync("src", { recursive: true })
    .filter((path) => /\.(?:astro|ts|js)$/.test(path))
    .map((path) => `src/${path}`);
  const patterns = [
    /<(?:Text|Title|Said)\b[^>]*?\sname="([^"]+)"/g,
    /\b(?:say|label|hint|content)\("([^"]+)"/g,
    /\bcopy\["([^"]+)"\]/g,
  ];
  let reads = 0;
  for (const file of files) {
    const source = readFileSync(file, "utf8");
    for (const pattern of patterns) {
      for (const [, key] of source.matchAll(pattern)) {
        reads++;
        for (const [language, table] of Object.entries(known))
          assert.ok(Object.hasOwn(table, key), `${file}: ${language} is missing ${key}`);
      }
    }
  }
  assert.ok(reads > 100, "source scan must find key reads");
});

test("the feminine article check catches the contraction that starts with a non-ASCII letter", () => {
  for (const text of ["Peça à Orbit", "Fale com a Orbit", "A Orbit ajuda", "Conversa da Orbit"]) {
    assert.match(text, feminineOrbit, text);
  }
  for (const text of [
    "Peça ao Orbit",
    "Conversa com o Orbit",
    "Para o Orbit",
    "Fale com ele, o Orbit",
  ]) {
    assert.doesNotMatch(text, feminineOrbit, text);
  }
});
