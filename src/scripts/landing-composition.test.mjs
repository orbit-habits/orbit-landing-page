import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { runnerImport } from "vite";
import { moduleLoader } from "../../tools/lib/mini-dom.mjs";
import { stylesheetRules } from "../../tools/lib/stylesheet-rules.mjs";

const viteOptions = { configFile: false, envPrefix: "PUBLIC_", logLevel: "silent" };
const load = moduleLoader({ Intl });
const { translations } = load("src/i18n/translations.ts");
const component = (name) => readFileSync(`src/components/${name}.astro`, "utf8");
const rules = stylesheetRules(readFileSync("src/styles/page.css", "utf8"));
const declarations = (selector) =>
  rules
    .filter((rule) => rule.selector.split(/,\s*/).includes(selector))
    .map((rule) => rule.declarations)
    .join("\n");

test("the home page keeps the order of its sections and of its features", () => {
  const page = readFileSync("src/pages/index.astro", "utf8");
  const drawn = [...page.slice(page.indexOf("<Layout")).matchAll(/<([A-Z]\w+) \/>/g)];
  assert.deepEqual(
    drawn.map(([, name]) => name),
    [
      ...["FaceSymbol", "Hero", "Trust", "Intro"],
      ...["Week", "Month", "Metrics", "Breakdown", "Streak", "Goal", "Awards"],
      ...["Plans", "Waitlist", "Questions", "Final"],
    ],
  );
  assert.match(page, /\{!appStoreUrl && <Waitlist \/>\}/);
  const layout = readFileSync("src/layouts/Layout.astro", "utf8");
  assert.match(layout, /<slot \/><PauseMotion \/><\/main>/, "every page can pause its scenes");
});

test("the trust section renders the approved checkable facts in both locales", () => {
  const trust = component("Trust");
  const facts = {
    en: [
      ["Free plan", "Pro free for 7 days"],
      ["You approve", "every change first"],
      ["Android, web and desktop", "iPhone waitlist open"],
    ],
    "pt-BR": [
      ["Plano grátis", "Pro grátis por 7 dias"],
      ["Você aprova", "cada mudança antes"],
      ["Android, web e desktop", "Lista de espera do iPhone aberta"],
    ],
  };
  const keys = [
    ["trust.free.title", "trust.free.caption"],
    ["trust.approval.title", "trust.approval.caption"],
    ["hero.platforms", "trust.platforms.caption"],
  ];
  for (const key of keys.flat()) assert.ok(trust.includes(`"${key}"`), key);
  for (const [language, expected] of Object.entries(facts))
    assert.deepEqual(
      keys.map((pair) => pair.map((key) => translations[language][key])),
      expected,
    );
});

test("pricing actions stay at the bottom independently of list length and hug their labels", () => {
  for (const [, plan] of component("Plans").matchAll(/<article\b([\s\S]*?)<\/article>/g))
    assert.match(plan, /<Text\s+as="a"[^>]*class="pill [^>]*\/>\s*$/, "the action ends the plan");
  assert.match(declarations(".plan"), /display:\s*flex/);
  assert.match(declarations(".plan"), /flex-direction:\s*column/);
  assert.match(declarations(".plan .pill"), /margin-top:\s*auto/);
  assert.match(declarations(".plan .pill"), /align-self:\s*start/);
});

test("the plans name the recommended one, and the yearly period comes first", () => {
  const plans = component("Plans");
  const [free, pro] = plans.split('id="plan-pro"');
  assert.ok(pro.includes("pricing.recommended"));
  assert.ok(!free.includes("pricing.recommended"));
  assert.deepEqual(
    [...plans.matchAll(/aria-checked="(\w+)"(?:\s+tabindex="(-?\d)")?\s+data-period="(\w+)"/g)].map(
      ([, checked, tabindex, period]) => [period, checked, tabindex],
    ),
    [
      ["year", "true", undefined],
      ["month", "false", "-1"],
    ],
  );
  assert.match(declarations(".switch"), /grid-template-columns:\s*1fr 1fr/);
});

test("pt-BR copy names the free plan Grátis and never Free", () => {
  assert.equal(translations["pt-BR"]["plan.free"], "Grátis");
  for (const [key, value] of Object.entries(translations["pt-BR"]))
    assert.doesNotMatch(value, /\bFree\b/u, key);
});

test("localized application offers use the same free plan name", () => {
  const prices = load("src/config/pricing.ts");
  assert.equal(prices.offersFor("en")[0].name, "Orbit Free");
  assert.equal(prices.offersFor("pt-BR")[0].name, "Orbit Grátis");
});

test("example figures derive from the chart and linked habit fixtures", () => {
  const { exampleDays, exampleGoal } = load("src/config/product-examples.ts");
  const percents = exampleDays.map(({ done, total }) => Math.round((done / total) * 100));
  assert.equal(percents.length, 7);
  assert.equal(Math.round(percents.reduce((sum, value) => sum + value, 0) / 7), 78);
  assert.equal(percents.filter((value) => value > 0).length, 6);
  assert.equal(translations.en["blocks.metrics.days"], "6 of 7");
  assert.equal(translations["pt-BR"]["blocks.metrics.days"], "6 de 7");
  assert.deepEqual({ ...exampleGoal }, { target: 30, progress: 9, linkedHabitCount: 3 });
  const cards = readFileSync("src/styles/cards.css", "utf8");
  for (const percent of new Set(percents.filter((value) => value > 0)))
    assert.ok(cards.includes(`.bar[data-percent="${percent}"] i`), `a bar of ${percent}%`);
});

test("every translation key has a source consumer", () => {
  const files = (directory) =>
    readdirSync(directory, { withFileTypes: true }).flatMap((entry) => {
      const path = `${directory}/${entry.name}`;
      return entry.isDirectory() ? files(path) : [path];
    });
  const source = files("src")
    .filter((path) => /\.(?:astro|ts|js)$/.test(path) && !path.endsWith("translations.ts"))
    .map((path) => readFileSync(path, "utf8"))
    .join("\n");
  const patterns = [...source.matchAll(/`([a-z][\w.]*\.)\$\{[^}]+\}([\w.]*)`/gi)].map(
    ([, start, end]) => new RegExp(`^${start}\\w+${end}$`.replaceAll(".", "\\.")),
  );
  for (const key of Object.keys(translations.en)) {
    assert.ok(
      source.includes(`"${key}"`) || patterns.some((pattern) => pattern.test(key)),
      `unused translation: ${key}`,
    );
  }
});

test("the Pro price derives from the configured monthly and yearly plan prices", () => {
  const source = readFileSync("src/config/pricing.ts", "utf8");
  assert.match(source, /plan\.monthly \/ 30 \/ 100/);
  assert.match(source, /plan\.yearly \/ 365 \/ 100/);
});

test("the footer groups product and legal links with no download list and no source-code link", () => {
  const footer = component("Footer");
  assert.doesNotMatch(footer, /github\.com|Source code|Código-fonte/);
  for (const key of ["footer.description", "footer.product", "footer.legal", "footer.controller"])
    assert.ok(footer.includes(`"${key}"`), key);
  assert.doesNotMatch(footer, /desktopDownloads|footer\.android|googlePlayUrl|orbit-install-qr/);
  assert.doesNotMatch(footer, /data-(?:desktop-download|download-target|ios-trigger)/);
  const legal = footer.slice(footer.indexOf('aria-labelledby="foot-legal"'));
  assert.equal(legal.split('id="cookies"').length, 2);
  for (const path of ["/privacy", "/terms"]) assert.ok(legal.includes("${appUrl}" + path), path);
});

test("the header leads to the features, the plans and the downloads of the home page from every page", () => {
  const header = component("Header");
  assert.match(header, /home \? `#\$\{id\}` : `\/#\$\{id\}`/);
  for (const id of ["features", "pricing", "downloads"])
    assert.ok(header.includes(`href={section("${id}")}`), id);
});

test("all app and install links and QR generation share environment-backed production defaults", async () => {
  const staging = {
    PUBLIC_APP_URL: "https://app-staging.useorbit.org",
    PUBLIC_ANDROID_INSTALL_URL:
      "https://play.google.com/store/apps/details?id=org.useorbit.app.staging",
  };
  async function withEnvironment(environment, path) {
    const saved = Object.keys(staging).map((name) => [name, process.env[name]]);
    for (const name of Object.keys(staging)) delete process.env[name];
    Object.assign(process.env, environment);
    try {
      return (await runnerImport(path, viteOptions)).module;
    } finally {
      for (const [name, value] of saved) {
        if (value === undefined) delete process.env[name];
        else process.env[name] = value;
      }
    }
  }
  const production = await withEnvironment({}, "/src/config/links.ts");
  assert.equal(production.appUrl, "https://app.useorbit.org");
  assert.equal(
    production.googlePlayUrl,
    "https://play.google.com/store/apps/details?id=org.useorbit.app",
  );
  const stagingLinks = await withEnvironment(staging, "/src/config/links.ts");
  assert.equal(stagingLinks.appUrl, staging.PUBLIC_APP_URL);
  assert.equal(stagingLinks.googlePlayUrl, staging.PUBLIC_ANDROID_INSTALL_URL);
  for (const path of [
    "src/layouts/Layout.astro",
    "src/pages/waitlist-confirmed.astro",
    "src/pages/orbit-install-qr.svg.ts",
    ...["Header", "Hero", "Downloads", "Plans", "Final", "Footer", "Consent"].map(
      (name) => `src/components/${name}.astro`,
    ),
  ]) {
    const source = readFileSync(path, "utf8");
    assert.match(source, /from "\.\.\/config\/links"/);
    assert.doesNotMatch(source, /https:\/\/(?:app\.useorbit|play\.google)/);
  }
  const { default: qrcode } = await import("qrcode-generator");
  const endpoint = await withEnvironment(staging, "/src/pages/orbit-install-qr.svg.ts");
  const expected = qrcode(0, "H");
  expected.addData(staging.PUBLIC_ANDROID_INSTALL_URL);
  expected.make();
  assert.equal(
    await endpoint.GET().text(),
    expected.createSvgTag({ cellSize: 4, margin: 16, scalable: true }),
  );
  const workflow = readFileSync(".github/workflows/release.yml", "utf8");
  assert.ok(workflow.includes(staging.PUBLIC_APP_URL));
  assert.ok(workflow.includes(staging.PUBLIC_ANDROID_INSTALL_URL));
});

test("Pro states the approved weekly pool, and no text of the repository states the retired one", () => {
  for (const [language, pricing, faq] of [
    ["en", "100 AI messages a week", "100 AI messages a week and Google Calendar import."],
    [
      "pt-BR",
      "100 mensagens de IA por semana",
      "100 mensagens de IA por semana e a importação do Google Agenda.",
    ],
  ]) {
    assert.equal(translations[language]["pricing.pro.ai"], pricing);
    assert.equal(translations[language]["faq.plans.a"], faq);
  }
  const retired = new RegExp(
    `\\b${200 + 50}(?:\\s+[\\p{L}]+){0,2}\\s+(?:messages|mensagens)`,
    "iu",
  );
  assert.match(`${200 + 50} AI messages`, retired);
  const files = execFileSync("git", ["ls-files", "-co", "--exclude-standard", "-z"], {
    encoding: "utf8",
  })
    .split("\0")
    .filter((file) => /\.(?:astro|ts|js|mjs|md|txt|json|ya?ml|html|svg)$/.test(file))
    .filter(existsSync);
  assert.ok(files.length > 80);
  for (const file of files) assert.doesNotMatch(readFileSync(file, "utf8"), retired, file);
});
