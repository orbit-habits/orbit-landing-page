import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import vm from "node:vm";
import { gzipSync } from "node:zlib";
import { parse } from "@astrojs/compiler";
import qrcode from "qrcode-generator";
import { appStoreEntryUrl } from "../src/config/app-store.ts";
import { scriptsFrom } from "../src/scripts/html.test-helper.mjs";
import { moduleLoader, openPage } from "./lib/mini-dom.mjs";

const HOME = "dist/index.html";
const MISSING = "dist/404.html";
const CONFIRMED = "dist/waitlist-confirmed/index.html";
const read = (file) => readFileSync(file, "utf8");
const html = read(HOME);
const storeUrl = appStoreEntryUrl(process.env.PUBLIC_IOS_APP_STORE_URL);
const appUrl = process.env.PUBLIC_APP_URL || "https://app.useorbit.org";
const playUrl =
  process.env.PUBLIC_ANDROID_INSTALL_URL ||
  "https://play.google.com/store/apps/details?id=org.useorbit.app";
const { translations } = moduleLoader({})("src/i18n/translations.ts");
const builtPages = readdirSync("dist", { recursive: true })
  .filter((path) => path.endsWith(".html"))
  .map((path) => `dist/${path}`);
const structured = scriptsFrom(html)
  .filter(({ attributes }) => attributes.type === "application/ld+json")
  .map(({ body }) => JSON.parse(body));
const attributes = (element, ...names) => names.map((name) => element.getAttribute(name));
const analytics = (element) =>
  attributes(element, "data-analytics-event", "data-analytics-surface");

/** Opens a built page and speaks one language on it, as the visitor of that language sees it. */
function speak(file, language) {
  const page = openPage(read(file), { cookie: `orbit_lang=${language}` });
  page.load("src/scripts/i18n.ts");
  if (file === CONFIRMED) page.load("src/scripts/confirmed.ts");
  return page;
}

for (const [region, event, surface] of [
  ["#top", "header_app_cta_clicked", "header"],
  ["#hero", "hero_app_cta_clicked", "hero"],
  ["#final", "hero_app_cta_clicked", "footer"],
]) {
  test(`the app action of ${region} keeps its attribution, its texts and its destination`, () => {
    for (const [language, text] of [
      ["en", "Open Orbit"],
      ["pt-BR", "Abrir Orbit"],
    ]) {
      const page = speak(HOME, language);
      const actions = page.one(region).querySelectorAll(`[data-analytics-event="${event}"]`);
      assert.equal(actions.length, 1);
      const [action] = actions;
      assert.deepEqual(analytics(action), [event, surface]);
      assert.equal(action.localName, "a");
      assert.equal(action.textContent, text);
      assert.equal(action.getAttribute("href"), appUrl);
      assert.ok(action.hasAttribute("data-app-entry"));
      assert.equal(action.hasAttribute("target"), false);
    }
    assert.equal(
      html.split(`data-analytics-event="${event}"`).length - 1,
      event === "hero_app_cta_clicked" ? 2 : 1,
    );
  });
}

for (const [plan, texts, path] of [
  ["free", { en: "Start free", "pt-BR": "Começar grátis" }, ""],
  ["pro", { en: "Try Pro", "pt-BR": "Testar o Pro" }, "/upgrade"],
]) {
  test(`the built ${plan} pricing action keeps its attribution, copy and destination`, () => {
    for (const language of ["en", "pt-BR"]) {
      const page = speak(HOME, language);
      assert.equal(page.all("#pricing a").length, 2);
      const actions = page.all(`#plan-${plan} a`);
      assert.equal(actions.length, 1);
      assert.equal(actions[0].textContent, texts[language]);
      assert.deepEqual(analytics(actions[0]), [`pricing_${plan}_cta_clicked`, `pricing_${plan}`]);
      assert.equal(actions[0].getAttribute("href"), `${appUrl}${path}`);
      assert.ok(actions[0].hasAttribute("data-app-entry"));
    }
  });
}

test("the application metadata describes Orbit as the AI without retired FAQ structured data", () => {
  assert.equal(structured.length, 1);
  assert.doesNotMatch(html, /FAQPage/);
  const applications = structured[0]["@graph"].filter((entry) =>
    /Application$/.test(entry["@type"]),
  );
  assert.equal(applications.length, storeUrl ? 5 : 4);
  for (const app of applications) {
    assert.match(
      app.description,
      /^Fell off your routine\? Tell Orbit what you did, and it logs your habits/,
    );
    assert.deepEqual(
      app.offers.map(({ price }) => price),
      [0, 9.99, 69.99],
    );
    assert.ok(app.offers.every(({ priceCurrency }) => priceCurrency === "USD"));
  }
});

test("only the home page is open to search engines, and the others name no application", () => {
  assert.equal(builtPages.length, 3);
  for (const file of builtPages) {
    const page = openPage(read(file));
    const home = file === HOME;
    assert.equal(
      page.one('meta[name="robots"]').getAttribute("content"),
      home ? "index, follow" : "noindex, nofollow",
      file,
    );
    assert.equal(page.all('link[rel="canonical"]').length, home ? 1 : 0, file);
    assert.equal(page.all('meta[property="og:url"]').length, home ? 1 : 0, file);
    const graph = JSON.parse(page.one('script[type="application/ld+json"]').textContent)["@graph"];
    assert.equal(
      graph.some((entry) => /Application$/.test(entry["@type"])),
      home,
      file,
    );
  }
  assert.equal(
    openPage(html).one('link[rel="canonical"]').getAttribute("href"),
    "https://useorbit.org/",
  );
});

test("all built pages expose translated copy and stable waitlist controls", () => {
  for (const file of builtPages) {
    const page = openPage(read(file));
    assert.equal(page.byId("lang").localName, "button");
    assert.match(page.one("title").getAttribute("data-t"), /^meta\./);
    assert.match(page.one('meta[name="viewport"]').getAttribute("content"), /viewport-fit=cover/);
  }
  if (storeUrl) return;
  const page = openPage(html);
  const email = page.byId("email");
  const label = page.one('label[for="email"]');
  assert.equal(label.getAttribute("data-t"), "ios.label");
  for (const id of email.getAttribute("aria-describedby").split(" ")) assert.ok(page.byId(id), id);
  assert.equal(
    email.getAttribute("aria-describedby"),
    "waitlist-status waitlist-privacy",
    "the field names its message and its privacy note",
  );
  assert.equal(page.byId("waitlist-status").getAttribute("role"), "status");
  assert.equal(page.byId("waitlist-send").getAttribute("type"), "submit");
  assert.equal(page.byId("waitlist").contains(page.byId("waitlist-send")), true);
  assert.equal(!!page.byId("waitlist-turnstile"), !!process.env.PUBLIC_TURNSTILE_SITE_KEY);
});

test("confirmation uses native hidden state for both response paths", () => {
  for (const [search, invalid] of [
    ["", false],
    ["?status=invalid", true],
  ]) {
    const page = openPage(read(CONFIRMED), {
      search,
      stubs: { "src/scene/scenes.js": () => ({}) },
    });
    const [ok, wrong] = [page.byId("confirmed-ok"), page.byId("confirmed-invalid")];
    assert.deepEqual([ok.hidden, wrong.hidden], [false, true], "the build shows the good answer");
    page.load("src/pages/waitlist-confirmed.astro");
    assert.deepEqual([ok.hidden, wrong.hidden], [invalid, !invalid]);
    const shown = [ok, wrong]
      .filter(({ hidden }) => !hidden)
      .flatMap((x) => x.querySelectorAll("a"));
    assert.deepEqual(
      shown.map((link) => link.getAttribute("href")),
      [invalid ? (storeUrl ? "/#downloads" : "/#ios") : appUrl],
    );
  }
});

/** The Lighthouse limits, and the pages that Lighthouse visits. The script limit lives only there. */
const { collect, assert: limits } = JSON.parse(read("lighthouserc.json")).ci;
const visited = builtPages.filter(
  (file) => !collect.autodiscoverUrlBlocklist.includes(file.slice("dist".length)),
);
const budgetOf = (file) => {
  const url = `http://localhost${file.slice("dist".length)}`;
  const budgets = limits.assertMatrix
    .filter(({ matchingUrlPattern }) => new RegExp(matchingUrlPattern).test(url))
    .flatMap(({ assertions }) => assertions["resource-summary:script:size"] ?? [])
    .filter((value) => typeof value === "object")
    .map(({ maxNumericValue }) => maxNumericValue);
  assert.equal(budgets.length, 1, `${file} has one script limit`);
  return budgets[0];
};
const chunkPath = (specifier, from) => new URL(specifier, `https://useorbit.org${from}`).pathname;
const imported = (code, pattern, from) =>
  [...code.matchAll(pattern)].map(([, specifier]) => chunkPath(specifier, from));

/** The compressed scripts of the first screen: each start script, the stage and the scenes that it makes. */
function firstScreenBytes(page) {
  const seen = new Set();
  const visit = (path) => {
    if (seen.has(path)) return 0;
    seen.add(path);
    const code = read(`dist${path}`);
    const next = imported(code, /(?:from|import)\s*["'`]([^"'`]+\.js)["'`]/g, path);
    return gzipSync(code).length + next.reduce((sum, one) => sum + visit(one), 0);
  };
  let bytes = 0;
  for (const { attributes: own, body } of scriptsFrom(page)) {
    if (own.type === "application/ld+json") continue;
    bytes += own.src ? visit(own.src) : gzipSync(body).length;
  }
  const [loader] = [...seen].flatMap((path) =>
    imported(read(`dist${path}`), /import\(\s*["'`]([^"'`]*\/scenes\.[^"'`]+\.js)["'`]/g, path),
  );
  assert.ok(loader, "the start scripts load the loader of the scenes");
  bytes += visit(loader);
  const code = read(`dist${loader}`);
  const document = openPage(page);
  const near = document.all(".shot").slice(0, 2);
  for (const canvas of near.flatMap((section) => section.querySelectorAll("canvas"))) {
    const scene = code.slice(code.indexOf(`"${canvas.id}":`));
    const [path] = imported(scene, /import\(\s*["'`]([^"'`]+\.js)["'`]/g, loader);
    assert.ok(path, `${canvas.id} has a scene`);
    bytes += visit(path);
  }
  const stage = imported(code, /import\(\s*["'`]([^"'`]*\/stage\.[^"'`]+\.js)["'`]/g, loader);
  assert.equal(stage.length, 1);
  return bytes + visit(stage[0]);
}

test("Lighthouse visits the home page and the page of a missing address", () => {
  assert.deepEqual([...visited].sort(), [MISSING, HOME]);
});

for (const file of visited) {
  test(`${file}: the scripts of the first screen stay inside the script limit of Lighthouse`, () => {
    const page = read(file);
    const budget = budgetOf(file);
    const bytes = firstScreenBytes(page);
    assert.ok(bytes > 0, "the budget must count the script graph");
    assert.ok(bytes <= budget, `${bytes} script bytes exceed ${budget}`);
    for (const closing of ["</script>", "</script/foo>", "</script/ >"]) {
      const other = page.replaceAll("</script>", closing);
      assert.equal(firstScreenBytes(other), bytes, `${closing}: every script must count`);
      const heavy = randomBytes(budget).toString("base64");
      const oversized = firstScreenBytes(`${other}<script>"${heavy}"${closing}`);
      assert.ok(oversized > budget, "an oversized inline script must exceed the budget");
    }
  });
}

test("the app entry inventory opts in only the intended HTTPS anchors", () => {
  const home = openPage(html);
  const confirmed = openPage(read(CONFIRMED));
  const entries = (page) => page.all("[data-app-entry]");
  assert.deepEqual(
    entries(home).map((link) => attributes(link, "href", "data-analytics-surface")),
    [
      [appUrl, "header"],
      [appUrl, "hero"],
      [appUrl, "pricing_free"],
      [`${appUrl}/upgrade`, "pricing_pro"],
      [appUrl, "footer"],
      [appUrl, null],
    ],
  );
  assert.deepEqual(
    entries(confirmed).map((link) => attributes(link, "href", "data-analytics-surface")),
    [
      [appUrl, "header"],
      [appUrl, null],
      [appUrl, null],
    ],
  );
  for (const link of [...entries(home), ...entries(confirmed)]) {
    assert.equal(link.localName, "a");
    assert.equal(link.hasAttribute("target"), false);
  }
  for (const href of [
    playUrl,
    `${appUrl}/privacy`,
    `${appUrl}/terms`,
    storeUrl ? new URL(storeUrl).href : "#ios",
    "#features",
    "mailto:contact@useorbit.org",
  ]) {
    const links = home.all("a").filter((link) => link.getAttribute("href") === href);
    assert.ok(links.length > 0, href);
    assert.ok(
      links.every((link) => !link.hasAttribute("data-app-entry")),
      href,
    );
  }
  const retry = confirmed.one("#confirmed-invalid a");
  assert.equal(retry.getAttribute("href"), storeUrl ? "/#downloads" : "/#ios");
  assert.equal(retry.hasAttribute("data-app-entry"), false);
});

test("each install action reaches its own store with its own attribution", () => {
  const home = openPage(html);
  const linksTo = (href) => home.all("a").filter((link) => link.getAttribute("href") === href);
  assert.deepEqual(linksTo(playUrl).map(analytics), [
    ["android_install_clicked", "footer"],
    ["android_install_clicked", "footer_qr"],
    ["android_install_clicked", "final"],
  ]);
  assert.deepEqual(
    storeUrl ? linksTo(new URL(storeUrl).href).map(analytics) : home.all('[href*="apple.com"]'),
    storeUrl
      ? [
          ["ios_install_clicked", "footer"],
          ["ios_install_clicked", "final"],
        ]
      : [],
  );
  assert.doesNotMatch(html, /hero_google_play_cta_clicked/);
  assert.equal(
    structured[0]["@graph"].find((entry) => entry.operatingSystem === "Android").installUrl,
    playUrl,
  );
});

test("the QR code opens the Google Play page and says so in both languages", () => {
  for (const [language, text] of [
    ["en", "Install on Android"],
    ["pt-BR", "Instalar no Android"],
  ]) {
    const qr = speak(HOME, language).one("a.qr");
    assert.equal(qr.getAttribute("href"), playUrl);
    assert.equal(qr.textContent.trim(), text);
    assert.equal(qr.querySelector("img").getAttribute("src"), "/orbit-install-qr.svg");
  }
  const expected = qrcode(0, "H");
  expected.addData(playUrl);
  expected.make();
  assert.equal(
    read("dist/orbit-install-qr.svg"),
    expected.createSvgTag({ cellSize: 4, margin: 16, scalable: true }),
  );
});

const storeCopy = [
  {
    file: CONFIRMED,
    region: "#confirmed-ok",
    waitlist: "waitlistConfirmed.ok.body",
    store: [
      "Your email is confirmed. Orbit is on the App Store now.",
      "Seu email está confirmado. O Orbit já está na App Store.",
    ],
  },
  {
    file: CONFIRMED,
    region: "#confirmed-invalid",
    waitlist: "waitlistConfirmed.invalid.body",
    store: [
      "Your confirmation link is invalid or has expired. Orbit is on the App Store now, so you do not need a new link.",
      "Seu link de confirmação é inválido ou expirou. O Orbit já está na App Store, então você não precisa de outro link.",
    ],
  },
  {
    file: CONFIRMED,
    region: "#confirmed-invalid",
    waitlist: "waitlistConfirmed.retry",
    store: ["Download Orbit", "Baixar o Orbit"],
  },
  {
    file: MISSING,
    region: "#main",
    waitlist: "notFound.body",
    store: [
      "This page does not exist. Return to Orbit to find the app.",
      "Esta página não existe. Volte ao Orbit para encontrar o app.",
    ],
  },
];

test(`the secondary pages speak of the ${storeUrl ? "App Store" : "waitlist"} in both languages`, () => {
  for (const { file, region, waitlist, store } of storeCopy) {
    ["en", "pt-BR"].forEach((language, i) => {
      const area = speak(file, language).one(region);
      const texts = area.querySelectorAll("p, a").map((element) => element.textContent);
      assert.equal(texts.includes(translations[language][waitlist]), !storeUrl, waitlist);
      assert.equal(texts.includes(store[i]), !!storeUrl, store[i]);
      if (storeUrl)
        assert.doesNotMatch(area.textContent, /waitlist|join the list|na lista de novo/i);
    });
  }
});

test("every page binds the app entry and the analytics at once, and sends an event only with consent", () => {
  const sent = {
    hero: ["hero_app_cta_clicked", "hero"],
    footer: ["hero_app_cta_clicked", "footer"],
  };
  const { hostname } = new URL(appUrl);
  const enhanced = ["app.useorbit.org", "app-staging.useorbit.org"].includes(hostname);
  for (const file of builtPages) {
    for (const choice of ["accepted", "declined"]) {
      const source = read(file);
      const assignments = [];
      const captured = [];
      const page = openPage(source, {
        stored: { orbit_analytics_consent: choice },
        userAgent: "Mozilla/5.0 (Linux; Android 15) Chrome/140.0",
      });
      page.window.location.assign = (uri) => assignments.push(uri);
      const modules = scriptsFrom(source)
        .filter(({ attributes: own }) => own.type === "module")
        .map(({ attributes: own }) => read(`dist${own.src}`))
        .filter((code) => /orbit:analytics-ready|a\[data-app-entry\]/.test(code));
      assert.equal(modules.length, 2, "consent and routing are start scripts of the page");
      for (const code of modules) {
        assert.doesNotMatch(code, /^import\b/, "they wait for no other script");
        vm.runInContext(`(function() {${code}\n})()`, page.load.context);
      }
      page.window.dispatchEvent({
        type: "orbit:analytics-ready",
        detail: {
          opt_out_capturing() {},
          capture: (event, properties, options) =>
            captured.push(JSON.parse(JSON.stringify({ event, properties, options }))),
        },
      });
      const regions = file === HOME ? ["#hero", "#final"] : ["footer"];
      for (const region of regions) {
        const anchor = page.one(region).querySelector("a[data-app-entry]");
        assert.equal(anchor.click().defaultPrevented, enhanced);
        assert.equal(anchor.getAttribute("href"), appUrl);
      }
      assert.equal(assignments.length, enhanced ? regions.length : 0);
      assert.deepEqual(
        captured,
        choice === "accepted" && file === HOME
          ? Object.values(sent).map(([event, surface]) => ({
              event,
              properties: { surface },
              options: { transport: "sendBeacon", send_instantly: true },
            }))
          : [],
      );
    }
  }
});

test("built pages contain no executable inline scripts", () => {
  for (const file of builtPages) {
    for (const { attributes: own, body } of scriptsFrom(read(file))) {
      if (own.type === "application/ld+json") continue;
      assert.ok(own.src, `${file}: executable script must have a src`);
      assert.equal(body.trim(), "");
    }
  }
});

test("built pages contain no inline style, which the security header of the site refuses", () => {
  for (const file of builtPages) {
    assert.doesNotMatch(read(file), /<style\b/i, file);
    assert.doesNotMatch(read(file), /<[a-z][^>]*\sstyle\s*=/i, file);
  }
});

test("each built page can pause its scenes, and no heading of it skips a level", () => {
  for (const file of builtPages) {
    const page = openPage(read(file));
    assert.equal(page.all("#motion").length, 1, file);
    let above = 1;
    const spoken = page.all("h1, h2, h3, h4").filter((one) => !one.closest('[aria-hidden="true"]'));
    for (const heading of spoken) {
      const level = Number(heading.getAttribute("aria-level") ?? heading.tagName.slice(1));
      assert.ok(level <= above + 1, `${file}: ${heading.textContent}`);
      above = level;
    }
  }
});

test("JSON-LD keeps script-closing copy inside one data element", async () => {
  const { ast } = await parse(read("src/layouts/Layout.astro"));
  const descendants = (node) => [node, ...(node.children ?? []).flatMap(descendants)];
  const block = descendants(ast).find(
    (node) =>
      node.name === "script" &&
      node.attributes.some(({ name, value }) => name === "type" && value === "application/ld+json"),
  );
  const expression = block.attributes.find(({ name }) => name === "set:html").value;
  const malicious = "A </script><script>alert(1)</script> description";
  for (const home of [false, true]) {
    const data = { "@context": "https://schema.org", "@graph": [{ description: malicious }] };
    const serialized = vm.runInNewContext(`(${expression})`, { home, structuredData: data });
    const template = scriptsFrom(html).find(
      ({ attributes: own }) => own.type === "application/ld+json",
    ).body;
    const rendered = html.replace(template, () => serialized);
    const scripts = scriptsFrom(rendered);
    assert.equal(scripts.length, scriptsFrom(html).length);
    const json = scripts.filter(({ attributes: own }) => own.type === "application/ld+json");
    assert.equal(json.length, 1);
    assert.deepEqual(JSON.parse(json[0].body), data);
    assert.equal((serialized.match(/<\/script/gi) ?? []).length, 0);
  }
});

test("the waitlist uses POST and caps the native email field", { skip: !!storeUrl }, () => {
  const page = openPage(html);
  assert.equal(page.byId("waitlist").getAttribute("method"), "post");
  assert.deepEqual(attributes(page.byId("email"), "type", "name", "maxlength"), [
    "email",
    "email",
    "254",
  ]);
});

test("the brand links go to the top of the home page, and a missing page offers the way home", () => {
  for (const file of builtPages) {
    const page = openPage(read(file));
    for (const region of ["header", "footer"]) {
      const logos = page.all(`${region} a.logo`);
      assert.equal(logos.length, 1, `${file} ${region}`);
      assert.equal(logos[0].getAttribute("href"), file === HOME ? "#hero" : "/");
      assert.ok(logos[0].getAttribute("aria-label") || logos[0].textContent.trim());
    }
  }
  const home = openPage(read(MISSING)).one('[data-t="notFound.cta"]');
  assert.equal(home.localName, "a");
  assert.equal(home.getAttribute("href"), "/");
});

test("built consent markup reflects the PostHog key and retains the privacy link", () => {
  for (const file of builtPages) {
    const page = openPage(read(file));
    const banner = page.byId("consent");
    assert.equal(
      banner.getAttribute("data-analytics-enabled"),
      String(Boolean(process.env.PUBLIC_POSTHOG_KEY)),
    );
    assert.equal(banner.hidden, true);
    assert.equal(banner.querySelector("a").getAttribute("href"), `${appUrl}/privacy`);
    assert.ok(banner.contains(page.byId("consent-accept")));
    assert.ok(banner.contains(page.byId("consent-decline")));
    assert.equal(page.byId("cookies").getAttribute("aria-controls"), "consent");
  }
});

const iphoneSurfaces = [
  {
    surface: '[data-hero-download-label="iphone"]',
    store: ["Download on the App Store", "Baixar na App Store"],
    waitlist: ["iPhone waitlist", "Lista de espera do iPhone"],
  },
  {
    surface: '#downloads-list [data-download-target="iphone"]',
    store: ["Download on the App Store", "Baixar na App Store"],
    waitlist: ["iPhone waitlist", "Lista de espera do iPhone"],
  },
  {
    surface: '[data-key="platforms"] p',
    store: [
      "On iPhone, iPad, Android, the web, Mac and Windows.",
      translations["pt-BR"]["faq.platforms.aStore"],
    ],
    waitlist: ["The iPhone app has a waitlist.", "lista de espera"],
  },
  {
    surface: "#trust",
    store: ["iPhone on the App Store", translations["pt-BR"]["trust.platforms.captionStore"]],
    waitlist: ["iPhone waitlist open", translations["pt-BR"]["trust.platforms.caption"]],
  },
];

test(`the iPhone surfaces follow the ${storeUrl ? "App Store" : "waitlist"} build in both languages`, () => {
  ["en", "pt-BR"].forEach((language, i) => {
    const page = speak(HOME, language);
    for (const { surface, store, waitlist } of iphoneSurfaces) {
      const text = page.one(surface).textContent;
      const [shown, absent] = storeUrl ? [store, waitlist] : [waitlist, store];
      assert.ok(text.includes(shown[i]), `${surface} shows ${shown[i]}: ${text}`);
      assert.ok(!text.includes(absent[i]), `${surface} hides ${absent[i]}: ${text}`);
    }
    const entry = page.one('#downloads-list [data-download-target="iphone"]');
    assert.equal(entry.getAttribute("href"), storeUrl ? new URL(storeUrl).href : "#ios");
    assert.equal(entry.hasAttribute("data-ios-trigger"), !storeUrl);
    const answer = page.one('[data-key="platforms"]');
    assert.equal(answer.querySelectorAll('a[href="#ios"]').length, storeUrl ? 0 : 1);
    assert.equal(!!page.byId("ios"), !storeUrl);
    assert.equal(!!page.byId("waitlist"), !storeUrl);
    assert.equal(page.all('#final a[href*="apps.apple.com"]').length, storeUrl ? 1 : 0);
    if (storeUrl) {
      assert.doesNotMatch(page.document.body.textContent, /waitlist|lista de espera/i);
      for (const store of page.all("#final img[src*='app-store']".replaceAll("'", '"')))
        assert.ok(existsSync(`dist${store.getAttribute("src")}`));
    }
  });
});

/** Each script that the page can load, at the start or later, with its source. */
function loadableScripts(page) {
  const sources = new Map();
  const visit = (path) => {
    if (sources.has(path)) return;
    const code = read(`dist${path}`);
    sources.set(path, code);
    const pattern = /(?:from|import)\s*\(?\s*["'`]((?:\.\.?\/|\/)[^"'`]+\.js)["'`]/g;
    for (const next of imported(code, pattern, path)) visit(next);
  };
  for (const { attributes: own } of scriptsFrom(page)) if (own.src) visit(own.src);
  return sources;
}

test(`the built landing page, its loaded scripts and llms.txt follow the ${storeUrl ? "App Store" : "waitlist"} guard`, () => {
  const llms = read("dist/llms.txt");
  const scripts = loadableScripts(html);
  assert.ok(scripts.size > 20, "the guard follows the static and the dynamic imports of the page");
  const code = [...scripts.values()];
  const controls = ["waitlist-send", "waitlist-status", "waitlist-turnstile", "/api/waitlist"];
  assert.equal((llms.match(/waitlist/gi) ?? []).length, storeUrl ? 0 : 1);
  if (storeUrl) {
    assert.match(llms, /App Store/);
    for (const content of [html, llms, ...code]) {
      for (const token of [...controls, 'id="ios"', "data-ios-trigger", "challenges.cloudflare"])
        assert.ok(!content.includes(token), token);
      assert.doesNotMatch(content, /waitlist/i);
    }
    return;
  }
  assert.match(llms, /An iOS waitlist is available on the landing page\./);
  assert.doesNotMatch(llms, /App Store/);
  const joined = code.join("\n");
  for (const token of [...controls, "data-ios-trigger"])
    assert.ok(joined.includes(token), `the loaded scripts hold ${token}`);
});

test("the structured data names each platform that the page offers", () => {
  const graph = structured[0]["@graph"];
  const apps = graph.filter((entry) => entry.operatingSystem);
  assert.deepEqual(
    apps.map((entry) => entry.operatingSystem),
    storeUrl
      ? ["Web", "Android", "iOS", "macOS", "Windows"]
      : ["Web", "Android", "macOS", "Windows"],
  );
  if (storeUrl) {
    assert.equal(apps.find((entry) => entry.operatingSystem === "iOS").installUrl, storeUrl);
  }
  for (const [system, extension] of [
    ["macOS", ".dmg"],
    ["Windows", ".exe"],
  ]) {
    const url = apps.find((entry) => entry.operatingSystem === system).downloadUrl;
    assert.match(
      url,
      new RegExp(
        "^https://github\\.com/thomasluizon/orbit-ui-mobile/releases/download/desktop-production/orbit-.+\\" +
          extension +
          "$",
      ),
    );
  }
});
