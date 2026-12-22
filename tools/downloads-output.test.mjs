import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { appStoreEntryUrl } from "../src/config/app-store.ts";
import { openPage } from "./lib/mini-dom.mjs";

const html = readFileSync("dist/index.html", "utf8");
const storeUrl = appStoreEntryUrl(process.env.PUBLIC_IOS_APP_STORE_URL);
const MODIFIERS = ["ctrlKey", "metaKey", "shiftKey"];

function open(hash = "") {
  const page = openPage(html, { hash });
  page.load("src/scripts/downloads.ts");
  const toggle = page.byId("downloads-toggle");
  const panel = page.byId("downloads-panel");
  return {
    ...page,
    toggle,
    panel,
    wrapper: page.byId("downloads"),
    header: page.byId("nav-download"),
    hero: page.byId("hero-download"),
    entry: panel.querySelector("a"),
    elsewhere: page.one("#pricing h2"),
    isOpen() {
      const expanded = toggle.getAttribute("aria-expanded") === "true";
      assert.equal(panel.hidden, !expanded, "the button says what the panel shows");
      return expanded;
    },
    touch: (target) => {
      target.dispatch("pointerdown");
      return target.click();
    },
  };
}

test("the list is closed in the build, and the button names it", () => {
  const { toggle, panel, isOpen } = open();
  assert.equal(isOpen(), false);
  assert.equal(toggle.getAttribute("aria-controls"), panel.id);
  assert.equal(panel.getAttribute("role"), "region");
  assert.ok(panel.getAttribute("aria-label"));
});

test("a press on the button opens the list and the next press closes it, with no scroll", () => {
  const view = open();
  for (const expected of [true, false, true]) {
    view.touch(view.toggle.querySelector("svg"));
    assert.equal(view.isOpen(), expected);
  }
  for (const modifier of MODIFIERS) {
    const modified = open();
    modified.toggle.click({ [modifier]: true });
    assert.equal(modified.isOpen(), true, `${modifier}: a button has no new tab action`);
  }
  assert.deepEqual(view.document.scrolled, []);
  assert.equal(view.document.activeElement, null);
});

test("a downloads link opens the list, moves the focus to its button and scrolls to it, once for each press", () => {
  for (const name of ["header", "hero"]) {
    const view = open();
    assert.equal(view[name].getAttribute("href"), "#downloads");
    for (const presses of [1, 2]) {
      const event = view.touch(view[name]);
      assert.equal(event.defaultPrevented, true);
      assert.equal(view.isOpen(), true, "a link never closes the list");
      assert.equal(view.document.activeElement, view.toggle);
      assert.equal(view.document.scrolled.length, presses);
      assert.equal(view.document.scrolled.at(-1)[0], view.wrapper);
    }
  }
});

test("a modified press on a downloads link keeps the browser's new tab or new window action", () => {
  for (const modifier of MODIFIERS) {
    const view = open();
    const event = view.header.click({ [modifier]: true });
    assert.equal(event.defaultPrevented, false, modifier);
    assert.equal(view.isOpen(), false, modifier);
    assert.equal(view.document.activeElement, null, modifier);
    assert.deepEqual(view.document.scrolled, [], modifier);
  }
});

test("a visit to the downloads fragment opens the list and leaves the scroll and the focus to the browser", () => {
  const view = open("#downloads");
  assert.equal(view.isOpen(), true);
  assert.deepEqual(view.document.scrolled, []);
  assert.equal(view.document.activeElement, null);
  view.touch(view.toggle);
  assert.equal(view.isOpen(), false);
  assert.equal(open("#features").isOpen(), false);
});

test("Escape closes the list, and returns the focus to the button only from inside the list", () => {
  const inside = open("#downloads");
  inside.entry.focus();
  assert.equal(inside.press("Enter").defaultPrevented, false);
  assert.equal(inside.isOpen(), true);
  assert.equal(inside.press("Escape", inside.entry).defaultPrevented, true);
  assert.equal(inside.isOpen(), false);
  assert.equal(inside.document.activeElement, inside.toggle);

  const outside = open("#downloads");
  outside.elsewhere.focus();
  assert.equal(outside.press("Escape").defaultPrevented, true);
  assert.equal(outside.isOpen(), false);
  assert.equal(outside.document.activeElement, outside.elsewhere);
  assert.equal(outside.press("Escape").defaultPrevented, false, "a closed list leaves the key");
});

test("a press outside closes the list without the focus, and a press on the list does not", () => {
  const view = open("#downloads");
  view.panel.dispatch("pointerdown");
  view.entry.dispatch("pointerdown");
  assert.equal(view.isOpen(), true);
  const event = view.touch(view.elsewhere);
  assert.equal(view.isOpen(), false);
  assert.equal(event.defaultPrevented, false);
  assert.equal(view.document.activeElement, null);
  view.touch(view.toggle);
  assert.equal(view.isOpen(), true, "the button opens it again");
});

test("the choice of an entry closes the list and keeps its own destination", () => {
  for (const byKeyboard of [false, true]) {
    const view = open("#downloads");
    if (byKeyboard) view.entry.focus();
    const event = view.entry.click();
    assert.equal(view.isOpen(), false);
    assert.equal(event.defaultPrevented, false);
    assert.equal(view.document.activeElement, byKeyboard ? view.toggle : null);
  }
});

test("the focus that leaves the list for the page closes it", () => {
  const view = open("#downloads");
  for (const relatedTarget of [view.entry, view.toggle, null]) {
    view.entry.dispatch("focusout", { relatedTarget });
    assert.equal(view.isOpen(), true);
  }
  view.entry.dispatch("focusout", { relatedTarget: view.elsewhere });
  assert.equal(view.isOpen(), false);
  assert.equal(view.document.activeElement, null);
});

test("the iPhone entry of the list opens the App Store, or moves to the waitlist and its email", () => {
  const view = open("#downloads");
  const entry = view.panel.querySelector('[data-download-target="iphone"]');
  if (storeUrl) {
    assert.equal(entry.getAttribute("href"), storeUrl);
    return;
  }
  view.load("src/scripts/waitlist-section.ts");
  entry.focus();
  assert.equal(entry.click().defaultPrevented, true);
  assert.equal(view.isOpen(), false);
  assert.equal(view.window.location.hash, "#ios");
  assert.equal(view.document.activeElement, view.byId("email"));
  assert.equal(view.document.scrolled.at(-1)[0], view.byId("ios"));
});

test("each open of the list is one analytics event, and a close is none", async () => {
  const page = openPage(html, { stored: { orbit_analytics_consent: "accepted" } });
  const sent = [];
  page.load("src/scripts/consent.ts");
  page.load("src/scripts/downloads.ts");
  page.window.hear(
    {
      type: "orbit:analytics-ready",
      detail: { capture: (name, { surface }) => sent.push([name, surface]) },
    },
    false,
  );
  const toggle = page.byId("downloads-toggle");
  toggle.click();
  toggle.click();
  toggle.click();
  page.press("Escape");
  page.byId("nav-download").click();
  assert.deepEqual(sent, [
    ["download_list_opened", "hero_all_downloads"],
    ["download_list_opened", "hero_all_downloads"],
    ["download_list_opened", "header_download"],
  ]);
});
