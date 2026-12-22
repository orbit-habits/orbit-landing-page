import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { openPage } from "./lib/mini-dom.mjs";

const pages = ["index.html", "404.html", "waitlist-confirmed/index.html"];
const read = (page) => readFileSync(`dist/${page}`, "utf8");

function open(file = "index.html") {
  const page = openPage(read(file));
  page.load("src/scripts/header.ts");
  const burger = page.byId("burger");
  const menu = page.byId("menu");
  return {
    ...page,
    burger,
    menu,
    header: page.byId("top"),
    isOpen() {
      const expanded = burger.getAttribute("aria-expanded") === "true";
      assert.equal(menu.classList.contains("open"), expanded, "the button says what the menu does");
      return expanded;
    },
  };
}

for (const file of pages) {
  test(`${file}: the menu button opens and closes the links, and Escape returns the focus to it`, () => {
    const view = open(file);
    assert.equal(view.burger.getAttribute("aria-controls"), view.menu.id);
    assert.ok(view.burger.getAttribute("aria-label"));
    assert.equal(view.isOpen(), false);
    view.burger.click();
    assert.equal(view.isOpen(), true);
    assert.equal(view.document.activeElement, null, "a pointer leaves the focus alone");
    view.burger.click();
    assert.equal(view.isOpen(), false);

    view.burger.click({ detail: 0 });
    assert.equal(view.document.activeElement, view.menu.querySelector("a"));
    view.press("Escape");
    assert.equal(view.isOpen(), false);
    assert.equal(view.document.activeElement, view.burger);
  });
}

test("Escape leaves the focus alone when the menu is closed", () => {
  const view = open();
  view.byId("lang").focus();
  view.press("Escape");
  assert.equal(view.document.activeElement, view.byId("lang"));
});

test("a link of the menu closes it and keeps its own destination", () => {
  const view = open();
  view.burger.click();
  const event = view.menu.querySelector("a").click();
  assert.equal(view.isOpen(), false);
  assert.equal(event.defaultPrevented, false);
});

test("the focus that leaves the header closes the menu, and a move inside it does not", () => {
  const view = open();
  view.burger.click();
  view.burger.dispatch("focusout", { relatedTarget: view.menu.querySelector("a") });
  view.burger.dispatch("focusout", { relatedTarget: null });
  assert.equal(view.isOpen(), true);
  view.burger.dispatch("focusout", { relatedTarget: view.one("#pricing a") });
  assert.equal(view.isOpen(), false);
});

test("the header takes the ground of the section behind it", () => {
  const view = open();
  const place = (band, top) => {
    band.getBoundingClientRect = () => ({ top, bottom: top + 900 });
  };
  const bands = view.all(".shot, footer");
  bands.forEach((band, i) => place(band, i * 900));
  view.window.dispatchEvent({ type: "scroll" });
  assert.ok(view.header.classList.contains("dark"));
  assert.ok(view.header.classList.contains("high"), "at the top the header is clear");
  const light = bands.findIndex((band) => band.classList.contains("light"));
  assert.ok(light > 0, "the page has a light section");
  bands.forEach((band, i) => place(band, (i - light) * 900));
  view.window.scrollY = light * 900;
  view.window.dispatchEvent({ type: "scroll" });
  assert.ok(view.header.classList.contains("light"));
  assert.ok(!view.header.classList.contains("dark"));
  assert.ok(!view.header.classList.contains("high"));
});

test("each link of the header, the footer and the page reaches a real target", () => {
  const home = openPage(read("index.html"));
  const { origin } = new URL("https://useorbit.org");
  for (const file of pages) {
    const page = file === "index.html" ? home : openPage(read(file));
    for (const link of page.all("a[href]")) {
      const href = link.getAttribute("href");
      const { origin: target, pathname, hash } = new URL(href, `${origin}/`);
      if (target !== origin || !hash) continue;
      const at = href.startsWith("#") ? page : home;
      assert.ok(pathname === "/", href);
      assert.ok(at.byId(hash.slice(1)), `${file}: ${href} has no target`);
    }
  }
});
