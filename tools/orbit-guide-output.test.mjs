import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { appStoreEntryUrl } from "../src/config/app-store.ts";
import { openPage } from "./lib/mini-dom.mjs";

const storeUrl = appStoreEntryUrl(process.env.PUBLIC_IOS_APP_STORE_URL);
const pages = ["index.html", "404.html", "waitlist-confirmed/index.html"];
const open = (file, options) => openPage(readFileSync(`dist/${file}`, "utf8"), options);

test("the hero phones are inert, hidden from assistive technology and hold no control", () => {
  for (const language of ["en", "pt-BR"]) {
    const page = open("index.html", { cookie: `orbit_lang=${language}` });
    page.load("src/scripts/cards.ts");
    const fan = page.one("#hero .phones");
    assert.ok(fan.hasAttribute("inert"));
    assert.equal(fan.getAttribute("aria-hidden"), "true");
    assert.ok(fan.textContent.length > 200, "the phones are drawn");
    assert.equal(
      fan.querySelectorAll("a, button, input, select, textarea, form, details, [tabindex]").length,
      0,
    );
    for (const name of ["id", "data-app-entry", "aria-live", "role"])
      assert.equal(fan.querySelectorAll(`[${name}]`).length, 0, name);
  }
});

for (const file of pages) {
  test(`${file}: each id appears once, and each reference to an id has its element`, () => {
    const page = open(file);
    const ids = page.all("[id]").map((element) => element.id);
    assert.deepEqual(
      ids.filter((id, index) => ids.indexOf(id) !== index),
      [],
    );
    for (const name of ["aria-controls", "aria-labelledby", "aria-describedby", "for"]) {
      for (const element of page.all(`[${name}]`))
        for (const id of element.getAttribute(name).split(/\s+/))
          assert.ok(ids.includes(id), `${name}="${id}"`);
    }
  });

  test(`${file}: every canvas is hidden from assistive technology or has a name, in both languages`, () => {
    for (const language of ["en", "pt-BR"]) {
      const page = open(file, { cookie: `orbit_lang=${language}` });
      page.load("src/scripts/confirmed.ts");
      page.load("src/scripts/i18n.ts");
      const canvases = page.all("canvas");
      assert.ok(canvases.length > 0);
      for (const canvas of canvases) {
        const hidden = canvas.getAttribute("aria-hidden") === "true";
        const label = canvas.getAttribute("aria-label");
        assert.equal(hidden, !label, canvas.id);
        if (label) assert.equal(canvas.getAttribute("role"), "img", canvas.id);
        assert.equal(canvas.textContent, "", canvas.id);
      }
    }
  });
}

test("the scene of the hero says in words what it shows", () => {
  const scene = open("index.html").byId("c-hero").getAttribute("aria-label");
  for (const thing of ["shoe", "alarm clock", "pill bottle", "book", "glass of water", "plant"])
    assert.ok(scene.includes(thing), thing);
});

test("each guide line names Orbit as the speaker for assistive technology", () => {
  const lines = open("index.html").all(".line-said");
  assert.equal(
    lines.length,
    storeUrl ? 3 : 4,
    "the section guides with a line, without the waitlist guide once the App Store link is set",
  );
  for (const line of lines) {
    const [speaker] = line.children;
    assert.ok(speaker.classList.contains("unseen"));
    assert.equal(speaker.getAttribute("translate"), "no");
    assert.equal(speaker.textContent.trim(), "Orbit:");
    assert.match(line.textContent.trim(), /^Orbit:\s+\S/);
  }
});
