import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { openPage } from "./lib/mini-dom.mjs";

const html = readFileSync("dist/index.html", "utf8");

function open(now, language) {
  const page = openPage(html, { now, cookie: `orbit_lang=${language}` });
  const cards = page.load("src/scripts/cards.ts");
  const card = (name) => page.one(`[data-card="${name}"]`);
  return {
    ...page,
    cards,
    card,
    say: (name, part) => card(name).querySelector(`[data-say="${part}"]`).textContent,
    picked: (name) =>
      card(name)
        .querySelectorAll("button.day, button.bar")
        .filter((button) => button.getAttribute("aria-pressed") === "true"),
    speak(next) {
      while (page.document.documentElement.lang !== next) page.byId("lang").click();
    },
  };
}

// The expected texts are written by hand from the calendar, so a wrong date in the cards cannot pass
// by agreeing with a copy of the same code.
const cases = [
  {
    name: "a Monday after a month boundary shows the Sunday before it",
    now: new Date(2026, 2, 2, 9, 41),
    days: [23, 24, 25, 26, 27, 28, 1],
    month: { length: 31, lead: 6 },
    en: {
      title: "March",
      today: "Today, March 1",
      first: "Mon, Feb 23",
      last: "Sun, Mar 1",
      pager: "March 1",
      tuesday: "Tuesday, February 24",
    },
    "pt-BR": {
      title: "Março",
      today: "Hoje, 1 de março",
      first: "seg., 23 de fev.",
      last: "dom., 1 de mar.",
      pager: "1 de março",
      tuesday: "terça-feira, 24 de fevereiro",
    },
  },
  {
    name: "a Saturday after a leap day keeps the Sunday of its own week",
    now: new Date(2028, 2, 4, 0, 30),
    days: [21, 22, 23, 24, 25, 26, 27],
    month: { length: 29, lead: 1 },
    en: {
      title: "February",
      today: "Today, February 27",
      first: "Mon, Feb 21",
      last: "Sun, Feb 27",
      pager: "February 27",
      tuesday: "Tuesday, February 22",
    },
    "pt-BR": {
      title: "Fevereiro",
      today: "Hoje, 27 de fevereiro",
      first: "seg., 21 de fev.",
      last: "dom., 27 de fev.",
      pager: "27 de fevereiro",
      tuesday: "terça-feira, 22 de fevereiro",
    },
  },
  {
    name: "a Sunday is its own today",
    now: new Date(2026, 6, 26, 23, 59),
    days: [20, 21, 22, 23, 24, 25, 26],
    month: { length: 31, lead: 2 },
    en: {
      title: "July",
      today: "Today, July 26",
      first: "Mon, Jul 20",
      last: "Sun, Jul 26",
      pager: "July 26",
      tuesday: "Tuesday, July 21",
    },
    "pt-BR": {
      title: "Julho",
      today: "Hoje, 26 de julho",
      first: "seg., 20 de jul.",
      last: "dom., 26 de jul.",
      pager: "26 de julho",
      tuesday: "terça-feira, 21 de julho",
    },
  },
];

for (const { name, now, days, month, ...literals } of cases) {
  for (const language of ["en", "pt-BR"]) {
    const literal = literals[language];
    test(`${language}, ${name}: every example date follows the visitor's day and not the build's`, () => {
      const page = open(now, language);
      const week = page.card("week").querySelectorAll("button.day");
      assert.deepEqual(
        week.map((day) => Number(day.querySelector("b").textContent)),
        days,
      );
      assert.ok(week[1].getAttribute("aria-label").startsWith(`${literal.tuesday}, `));
      assert.deepEqual(page.picked("week"), [week[6]], "the week opens on its last day");
      assert.ok(week[6].classList.contains("now"));
      assert.match(page.say("week", "week"), language === "en" ? /^Today: / : /^Hoje: /);

      const bars = page.card("metrics").querySelectorAll("button.bar");
      assert.equal(bars.length, 7);
      assert.ok(bars[0].getAttribute("aria-label").startsWith(`${literal.first}, `));
      assert.ok(bars[6].getAttribute("aria-label").startsWith(`${literal.last}, `));
      assert.deepEqual(page.picked("metrics"), [bars[6]]);
      assert.equal(page.say("metrics", "date"), literal.last);
      assert.deepEqual(
        page
          .card("metrics")
          .querySelectorAll(".ends span")
          .map((end) => end.textContent),
        [literal.first, literal.last],
      );

      const calendar = page.card("month");
      assert.equal(calendar.querySelector(".nav-month b").textContent, literal.title);
      const cells = calendar.querySelector(".grid").children.filter((cell) => {
        return cell.localName !== "small";
      });
      assert.equal(cells.length % 7, 0, "each week of the month is whole");
      assert.equal(
        cells.findIndex((cell) => cell.localName === "button"),
        month.lead,
      );
      assert.deepEqual(
        calendar
          .querySelectorAll("button.day")
          .map((day) => Number(day.querySelector("b").textContent)),
        Array.from({ length: month.length }, (_, i) => i + 1),
      );
      const today = calendar.querySelectorAll("button.now");
      assert.equal(today.length, 1);
      assert.equal(Number(today[0].querySelector("b").textContent), days[6]);
      today[0].click();
      assert.equal(calendar.querySelector(".agenda h4").textContent, literal.today);

      const [one, two, three] = page.all("#hero .device");
      assert.equal(one.querySelector(".pager .mono").textContent, literal.pager);
      assert.equal(two.querySelector('[data-say="date"]').textContent, literal.last);
      assert.equal(three.querySelector(".nav-month b").textContent, literal.title);
    });
  }
}

test("a press on a day of the week selects it, says its result and keeps the focus on it", () => {
  const page = open(new Date(2026, 6, 28), "en");
  const said = [
    "Monday: all 5 habits done",
    "Tuesday: 4 of 5 habits done",
    "Wednesday: 2 of 3 habits done",
    "Thursday: no habits logged",
    "Friday: all 3 habits done",
    "Saturday: all 4 habits done",
    "Today: all 5 habits done",
  ];
  const buttons = page.card("week").querySelectorAll("button.day");
  buttons.forEach((button, i) => {
    button.focus();
    button.click();
    assert.deepEqual(page.picked("week"), [button]);
    assert.ok(button.isConnected, "the pressed day is not drawn again");
    assert.equal(page.document.activeElement, button);
    assert.equal(page.say("week", "week"), said[i]);
  });
  assert.equal(new Set(buttons.map((day) => day.getAttribute("aria-label"))).size, 7);
});

test("a press on a bar selects it and shows its date, its percent and its habits", () => {
  const page = open(new Date(2026, 6, 28), "en");
  const bars = page.card("metrics").querySelectorAll("button.bar");
  const expected = [
    ["Mon, Jul 20", "100%", "5 of 5"],
    ["Tue, Jul 21", "80%", "4 of 5"],
    ["Wed, Jul 22", "67%", "2 of 3"],
    ["Thu, Jul 23", "0%", "0 of 3"],
    ["Fri, Jul 24", "100%", "3 of 3"],
    ["Sat, Jul 25", "100%", "4 of 4"],
    ["Sun, Jul 26", "100%", "5 of 5"],
  ];
  bars.forEach((bar, i) => {
    bar.click();
    const [date, value, done] = expected[i];
    assert.deepEqual(page.picked("metrics"), [bar]);
    assert.equal(bar.getAttribute("aria-label"), `${date}, ${value}`);
    assert.equal(page.say("metrics", "date"), date);
    assert.equal(page.say("metrics", "value"), value);
    assert.ok(page.say("metrics", "done").startsWith(done), page.say("metrics", "done"));
  });
  assert.equal(page.card("metrics").querySelector(".bars").getAttribute("role"), "group");
  assert.equal(
    page.card("metrics").querySelector(".readout").getAttribute("aria-live"),
    "polite",
    "the new day is said aloud",
  );
});

test("the calendar turns its months, opens each day and keeps the focus on the pressed control", () => {
  const page = open(new Date(2026, 0, 6), "en");
  const calendar = page.card("month");
  const title = () => calendar.querySelector(".nav-month b").textContent;
  const agenda = () => calendar.querySelector(".agenda").textContent;
  assert.equal(title(), "January");
  assert.match(agenda(), /^Friday, January 2/, "it opens on the day with two events");
  assert.match(agenda(), /10:00/);
  assert.match(agenda(), /15:30/);

  calendar.querySelector('[data-turn="-1"]').click();
  assert.equal(title(), "Dec 2025", "another year shows its number");
  assert.equal(page.document.activeElement, calendar.querySelector('[data-turn="-1"]'));
  assert.equal(calendar.querySelectorAll("button.day").length, 31);
  calendar.querySelector('[data-turn="1"]').click();
  calendar.querySelector('[data-turn="1"]').click();
  assert.equal(title(), "February");
  assert.equal(page.document.activeElement, calendar.querySelector('[data-turn="1"]'));
  assert.equal(
    calendar.querySelectorAll("button.day").every((day) => day.classList.contains("future")),
    true,
  );
  calendar.querySelector('[data-turn="-1"]').click();

  calendar.querySelector('[data-day="-1"]').click();
  assert.deepEqual(page.picked("month"), [calendar.querySelector('[data-day="-1"]')]);
  assert.equal(page.document.activeElement, calendar.querySelector('[data-day="-1"]'));
  assert.match(agenda(), /^Saturday, January 3/);
  assert.match(agenda(), /4 of 4/);
  assert.match(agenda(), /No Google Calendar events on this day\.$/);
  calendar.querySelector('[data-day="1"]').click();
  assert.match(agenda(), /^Monday, January 5/);
  assert.doesNotMatch(agenda(), /\d of \d/, "a future day has no result");
});

test("the language button translates the cards in place and keeps the chosen days", () => {
  const page = open(new Date(2026, 6, 28), "en");
  page.card("week").querySelector('[data-week="1"]').click();
  page.card("metrics").querySelector('[data-bar="2"]').click();
  page.card("month").querySelector('[data-day="-3"]').click();
  page.speak("pt-BR");
  assert.match(page.say("week", "week"), /^Terça-feira: /);
  assert.equal(page.picked("week")[0].dataset.week, "1");
  assert.equal(page.say("metrics", "date"), "qua., 22 de jul.");
  assert.equal(page.picked("metrics")[0].dataset.bar, "2");
  assert.equal(page.picked("month")[0].dataset.day, "-3");
  assert.equal(page.card("month").querySelector(".nav-month b").textContent, "Julho");
  page.speak("en");
  assert.match(page.say("week", "week"), /^Tuesday: /);
});

test("a scene can show a day, and a press of the visitor wins for eight seconds", () => {
  const page = open(new Date(2026, 6, 28), "en");
  page.cards.show("week", 2);
  assert.equal(page.picked("week")[0].dataset.week, "2");
  page.card("week").querySelector('[data-week="4"]').click();
  page.wait(7999);
  page.cards.show("week", 5);
  page.cards.show("metric", 5);
  assert.equal(page.picked("week")[0].dataset.week, "4");
  assert.equal(page.picked("metrics")[0].dataset.bar, "6");
  page.wait(1);
  page.cards.show("week", 5);
  assert.equal(page.picked("week")[0].dataset.week, "5");
});

test("the AI examples of the build hold a static breakdown and a goal with its real progress", () => {
  const { one } = openPage(html);
  const breakdown = one('[data-card="breakdown"]');
  assert.equal(breakdown.querySelectorAll(".part").length, 3);
  assert.equal(breakdown.querySelectorAll("button, input").length, 0);
  const bar = one('[data-card="goal"] [role="progressbar"]');
  assert.deepEqual(
    ["aria-valuemin", "aria-valuenow", "aria-valuemax"].map((name) => bar.getAttribute(name)),
    ["0", "9", "30"],
  );
  assert.ok(bar.getAttribute("aria-label"));
  assert.match(one('[data-card="goal"] .goal-top .cap').textContent, /3/);
  const metrics = one('[data-card="metrics"]').innerHTML;
  assert.ok(
    metrics.indexOf('class="readout"') < metrics.indexOf('class="bars"'),
    "the readout comes before the bars",
  );
});
