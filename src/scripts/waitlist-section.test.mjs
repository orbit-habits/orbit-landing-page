import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { openPage } from "../../tools/lib/mini-dom.mjs";

const HTML = `<main>
  <a id="menu-entry" href="#ios" data-ios-trigger><span>iPhone waitlist</span></a>
  <a id="faq-entry" href="#ios" data-ios-trigger>iPhone waitlist</a>
  <a id="other" href="#faq">Questions</a>
  <section id="ios"><input id="email" /></section>
</main>`;

function open(hash = "") {
  const page = openPage(HTML, { hash });
  const focused = [];
  const email = page.byId("email");
  const focus = email.focus.bind(email);
  email.focus = (options) => {
    focused.push({ ...options });
    focus();
  };
  page.load("src/scripts/waitlist-section.ts");
  return { ...page, email, focused, section: page.byId("ios") };
}

test("the ios fragment scrolls to the dedicated section and focuses its real email field", () => {
  const h = open("#ios");
  assert.deepEqual(h.document.scrolled, [[h.section]]);
  assert.deepEqual(h.focused, [{ preventScroll: true }]);
  assert.equal(h.document.activeElement, h.email);
});

test("the scroll takes its speed from the stylesheet, and less motion makes it instant", () => {
  const css = readFileSync("src/styles/global.css", "utf8");
  const page = readFileSync("src/styles/page.css", "utf8");
  assert.match(css, /html\s*\{[^}]*scroll-behavior:\s*smooth;/);
  assert.match(
    page,
    /@media \(prefers-reduced-motion: reduce\) \{\s*html \{\s*scroll-behavior: auto;/,
  );
});

test("the entries of the downloads and the FAQ repeat the same fragment behavior and history stays usable", () => {
  const h = open();
  assert.equal(h.document.scrolled.length, 0);
  for (const id of ["menu-entry", "faq-entry"])
    assert.ok(h.byId(id).click().defaultPrevented, `${id} keeps the page`);
  assert.equal(h.window.location.hash, "#ios");
  assert.equal(h.document.scrolled.length, 2);
  h.window.location.hash = "";
  h.window.dispatchEvent({ type: "popstate" });
  assert.equal(h.document.scrolled.length, 2);
  h.window.location.hash = "#ios";
  h.window.dispatchEvent({ type: "hashchange" });
  assert.equal(h.document.scrolled.length, 3);
});

test("a repeat press on an entry adds no second step to the history and still focuses the field", () => {
  const h = open();
  const steps = [];
  h.window.history.pushState = (_state, _title, url) => {
    steps.push(url);
    h.window.location.hash = url;
  };
  h.byId("menu-entry").click();
  h.byId("menu-entry").click();
  assert.deepEqual(steps, ["#ios"]);
  assert.equal(h.focused.length, 2);
});

test("an entry that comes after the script, or a press on its icon, still focuses the field", () => {
  const h = open("#ios");
  const other = h.byId("other");
  other.setAttribute("data-ios-trigger", "");
  assert.ok(other.click().defaultPrevented);
  assert.ok(h.one("#menu-entry span").click().defaultPrevented);
  assert.equal(h.document.scrolled.length, 3);
  assert.equal(h.document.activeElement, h.email);
});

test("a click outside every waitlist entry is left alone", () => {
  const h = open();
  assert.equal(h.byId("other").click().defaultPrevented, false);
  assert.equal(h.document.scrolled.length, 0);
  assert.equal(h.window.location.hash, "");
});

test("a click whose target is not an Element is left alone", () => {
  const h = open();
  const event = { type: "click", target: { closest: () => ({}) }, preventDefault: assert.fail };
  h.document.dispatchEvent(event);
  assert.equal(h.document.scrolled.length, 0);
});

test("the section precedes the questions and owns the waitlist and Turnstile controls", () => {
  const source = readFileSync("src/components/Waitlist.astro", "utf8");
  assert.match(source, /<section\s+id="ios"/);
  assert.doesNotMatch(source, /<dialog/);
  for (const id of [
    "waitlist",
    "email",
    "waitlist-send",
    "waitlist-status",
    "waitlist-turnstile",
    "waitlist-privacy",
  ])
    assert.ok(source.includes(`id="${id}"`), id);
  const page = readFileSync("src/pages/index.astro", "utf8");
  assert.ok(page.indexOf("<Waitlist />") > 0);
  assert.ok(page.indexOf("<Waitlist />") < page.indexOf("<Questions />"));
});
