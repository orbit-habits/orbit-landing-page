import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { appStoreEntryUrl } from "../src/config/app-store.ts";
import { openPage } from "./lib/mini-dom.mjs";
import { stylesheetRules } from "./lib/stylesheet-rules.mjs";

const storeUrl = appStoreEntryUrl(process.env.PUBLIC_IOS_APP_STORE_URL);
const html = readFileSync("dist/index.html", "utf8");
const page = openPage(html);
/** The text that a reader gets, with each run of spaces as one. */
const text = (element) => element.textContent.replace(/\s+/g, " ").trim();

const TITLES = [
  ["#hero", "Fell off your routine? Start again in one sentence."],
  ["#features", "What Orbit does for you"],
  [".f-week", "See your week at a glance."],
  [".f-calendar", "Plan the month with your Google Calendar."],
  [".f-metrics", "See your progress by week, month or year."],
  [".f-breakdown", "Orbit splits what you want into small habits."],
  [".f-streak", "A saved freeze protects your streak."],
  [".f-goal", "Link habits to a goal and watch it move."],
  [".f-awards", "Earn achievements and relive them in Wrapped."],
  ["#pricing", "Pick your plan"],
  ...(storeUrl ? [] : [["#ios", "Orbit is coming to iPhone."]]),
  ["#faq", "Common questions"],
  ["#final", "One sentence is all Orbit needs."],
];

test("with no script, the HTML of the build holds each section title once", () => {
  const titles = page.all("h1, h2");
  assert.deepEqual(
    titles.map(text),
    TITLES.map(([, title]) => title),
  );
  assert.equal(page.all("h1").length, 1);
  for (const [section, title] of TITLES)
    assert.equal(text(page.one(section).querySelector("h1, h2")), title);
  assert.ok(titles.every((title) => !title.classList.contains("wait")));
});

test("with no script, the HTML of the build holds each card with its content", () => {
  const cards = {
    week: ["Your week", "Today: all 5 habits done"],
    month: ["logged", "On your calendar"],
    metrics: ["Last 7 days", "78%", "6 of 7"],
    breakdown: ["Split the routine", "Dishes", "Laundry", "Bathroom", "Proposed"],
    progress: ["Progress", "12", "Current streak", "Saved freezes"],
    goal: ["30 days of moving", "9 of 30 days", "3 linked habits"],
    awards: ["Achievements", "First week", "First habit"],
  };
  for (const [name, parts] of Object.entries(cards)) {
    const found = page.all(`[data-card="${name}"]`);
    assert.equal(found.length, 1, name);
    for (const part of parts) assert.ok(text(found[0]).includes(part), `${name}: ${part}`);
  }
  assert.equal(page.one('[data-card="week"]').querySelectorAll(".day").length, 7);
  assert.equal(page.one('[data-card="metrics"]').querySelectorAll(".bar").length, 7);
  assert.ok(page.one('[data-card="month"]').querySelectorAll(".day").length >= 28);
});

test("with no script, the HTML of the build holds each price, also the monthly one", () => {
  assert.match(text(page.byId("plan-free")), /\$0(?!\.)/);
  const pro = text(page.byId("plan-pro"));
  assert.ok(pro.includes("$0.19/day"));
  assert.ok(pro.includes("$69.99 billed yearly"));
  const [monthly] = page.byId("plan-pro").querySelectorAll("noscript");
  assert.ok(monthly.textContent.includes("$9.99 billed monthly"));
});

test("with no script, each question has its answer in a native disclosure", () => {
  const questions = page.all("#questions details");
  assert.deepEqual(
    questions.map((question) => question.dataset.key),
    ["what", "approval", "miss", "plans", "platforms"],
  );
  for (const question of questions) {
    assert.match(text(question.querySelector("summary")), /\?$/);
    assert.ok(text(question.querySelector("p")).length > 20);
    assert.equal(question.getAttribute("name"), "questions", "one answer is open at a time");
    assert.equal(question.open, false);
  }
});

test("with no script, no control that needs one shows, and the downloads stay open to all", () => {
  const link = page.one("noscript").textContent.match(/href="([^"]+\.css)"/)[1];
  const rules = stylesheetRules(readFileSync(`dist${link}`, "utf8"));
  const hidden = rules
    .filter(({ declarations }) => /display:\s*none/.test(declarations))
    .flatMap(({ selector }) => selector.split(",").map((one) => one.trim()));
  for (const id of ["#lang", "#cookies", "#downloads-toggle", ".ride"])
    assert.ok(hidden.includes(id), id);
  const shown = rules.find(({ selector }) => selector.includes("#downloads-panel"));
  assert.ok(shown, "the list of downloads opens without its button");
  assert.ok(
    rules.some(({ selector }) => selector === "#top:focus-within nav"),
    "the menu of a phone opens with the focus",
  );
});
