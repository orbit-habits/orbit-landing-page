import {
  exampleBreakdown,
  exampleDay,
  exampleDays,
  exampleEvents,
  exampleGoal,
  type ExampleDay,
} from "../config/product-examples";
import { icon } from "./icons";
import { page, say, type TextKey } from "./text";

const now = new Date();

/** The example keeps one clock: its today is the last Sunday, so the week of the story is complete. */
export const TODAY = new Date(now.getFullYear(), now.getMonth(), now.getDate() - now.getDay());

const addDays = (date: Date, days: number) =>
  new Date(date.getFullYear(), date.getMonth(), date.getDate() + days);
const utc = (date: Date) => Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
const fromToday = (date: Date) => Math.round((utc(date) - utc(TODAY)) / 864e5);
const written = (date: Date, options: Intl.DateTimeFormatOptions) =>
  new Intl.DateTimeFormat(page.lang, options).format(date);
const capital = (text: string) => text.charAt(0).toUpperCase() + text.slice(1);
const percent = ({ done, total }: ExampleDay) => Math.round((done / total) * 100);
const outcome = ({ done, total }: ExampleDay) =>
  done >= total ? "full" : done ? "partial" : "none";

const MONDAY = new Date(2025, 0, 6);
const weekdayLetters = () =>
  Array.from({ length: 7 }, (_, i) => written(addDays(MONDAY, i), { weekday: "narrow" }));

const face =
  '<svg class="face" viewBox="0 0 16 12" width="16" height="12" aria-hidden="true"><use href="#face"/></svg>';

type DayCell = {
  date: Date;
  selected: boolean;
  data: string;
  letter?: string;
  pressable?: boolean;
};

function dayCell({ date, selected, data, letter, pressable = true }: DayCell) {
  const habits = exampleDay(fromToday(date));
  const kind = habits ? outcome(habits) : "future";
  const arc =
    habits && kind === "partial"
      ? `<svg class="arc" viewBox="0 0 34 34" aria-hidden="true"><circle cx="17" cy="17" r="16"/><circle class="sweep" cx="17" cy="17" r="16" pathLength="100" stroke-dasharray="${percent(habits)} 100"/></svg>`
      : "";
  const name = written(date, { weekday: "long", day: "numeric", month: "long" });
  const label = habits ? `${name}, ${say("calendar.summary", habits)}` : name;
  const tag = pressable ? "button" : "span";
  const control = pressable
    ? ` type="button" aria-pressed="${selected}" aria-label="${label}"`
    : "";
  const classes = ["day", kind, selected && "picked", fromToday(date) === 0 && "now"]
    .filter(Boolean)
    .join(" ");
  return `<${tag}${control} class="${classes}" data-${data}>${letter ? `<small>${letter}</small>` : ""}<i>${arc}<b>${date.getDate()}</b></i></${tag}>`;
}

export function week(selected: number) {
  const start = addDays(TODAY, -6);
  const date = addDays(start, selected);
  const habits = exampleDays[selected];
  const day = selected === 6 ? say("week.today") : capital(written(date, { weekday: "long" }));
  const cells = weekdayLetters().map((letter, i) =>
    dayCell({ date: addDays(start, i), selected: i === selected, letter, data: `week="${i}"` }),
  );
  return `<h3>${say("product.week")}</h3>
    <div class="days" role="group" aria-label="${say("blocks.metrics.choose")}">${cells.join("")}</div>
    <p class="cap" data-say="week">${say(`week.${outcome(habits)}`, { day, ...habits })}</p>`;
}

function monthCells(first: Date, selected: number, pressable: boolean) {
  const last = new Date(first.getFullYear(), first.getMonth() + 1, 0);
  const cells: string[] = [];
  let date = addDays(first, -((first.getDay() + 6) % 7));
  while (date <= last || cells.length % 7) {
    const offset = fromToday(date);
    const inMonth = date.getMonth() === first.getMonth();
    cells.push(
      inMonth
        ? dayCell({ date, selected: offset === selected, pressable, data: `day="${offset}"` })
        : "<span></span>",
    );
    date = addDays(date, 1);
  }
  return cells.join("");
}

function agenda(selected: number) {
  const date = addDays(TODAY, selected);
  const habits = exampleDay(selected);
  const events = exampleEvents(selected, date.getDay());
  const title =
    selected === 0
      ? say("calendar.todayWithDate", {
          date: written(date, { day: "numeric", month: "long" }),
        })
      : capital(written(date, { weekday: "long", day: "numeric", month: "long" }));
  const list = events.map(
    ({ name, time }) =>
      `<p class="event"><span>${say(name)}</span><span class="cap">${time}</span></p>`,
  );
  return `<section class="agenda"><h4 aria-level="3">${title}</h4>
    <p class="cap mono">${habits ? say("calendar.summary", habits) : say("calendar.notScheduled")}</p>
    <p class="cap">${say("calendar.events")}</p>
    ${list.join("") || `<p class="cap">${say("calendar.noEvents")}</p>`}</section>`;
}

export function month({ turned = 0, selected = -2, pressable = true } = {}) {
  const first = new Date(TODAY.getFullYear(), TODAY.getMonth() + turned, 1);
  const sameYear = first.getFullYear() === TODAY.getFullYear();
  const name = capital(written(first, { month: sameYear ? "long" : "short" }));
  const turn = (to: -1 | 1, label: TextKey) => {
    const arrow = icon(to < 0 ? "left" : "right");
    return pressable
      ? `<button type="button" class="turn" data-turn="${to}" aria-label="${say(label)}">${arrow}</button>`
      : `<span class="turn">${arrow}</span>`;
  };
  return `<div class="nav-month">${turn(-1, "calendar.previousMonth")}<b${pressable ? ' aria-live="polite"' : ""}>${name}${sameYear ? "" : ` ${first.getFullYear()}`}</b>${turn(1, "calendar.nextMonth")}</div>
    <div class="grid">${weekdayLetters()
      .map((letter) => `<small>${letter}</small>`)
      .join("")}${monthCells(first, selected, pressable)}</div>
    ${agenda(selected)}`;
}

export function metrics(selected: number, pressable = true) {
  const date = (i: number) =>
    written(addDays(TODAY, i - 6), { weekday: "short", day: "numeric", month: "short" });
  const average = Math.round(exampleDays.reduce((sum, day) => sum + percent(day), 0) / 7);
  const tag = pressable ? "button" : "span";
  const bars = exampleDays.map((day, i) => {
    const control = pressable
      ? ` type="button" aria-pressed="${i === selected}" aria-label="${date(i)}, ${percent(day)}%"`
      : "";
    return `<${tag}${control} class="bar${i === selected ? " picked" : ""}" data-bar="${i}" data-percent="${percent(day)}"><i><u class="pin"></u></i></${tag}>`;
  });
  const group = pressable ? ` role="group" aria-label="${say("blocks.metrics.choose")}"` : "";
  const day = exampleDays[selected];
  return `<h3>${say("blocks.metrics.title")}</h3>
    <div class="readout"${pressable ? ' aria-live="polite"' : ""}><span data-say="date">${date(selected)}</span><strong data-say="value">${percent(day)}%</strong><span data-say="done">${say("blocks.metrics.done", day)}</span></div>
    <div class="bars"${group}>${bars.join("")}</div>
    <div class="ends cap"><span>${date(0)}</span><span>${date(6)}</span></div>
    <dl><div><dt>${say("blocks.metrics.completion")}</dt><dd>${average}%</dd></div><div><dt>${say("blocks.metrics.active")}</dt><dd>${say("blocks.metrics.days")}</dd></div></dl>`;
}

export function breakdown() {
  const parts = exampleBreakdown.map(
    ({ habit, cadence }, i) =>
      `<div class="part" data-part="${i}"><b>${say(`blocks.breakdown.${habit}`)}</b><span class="cap">${say(`blocks.breakdown.${cadence}`)}</span></div>`,
  );
  return `<h3>${say("blocks.breakdown.title")}</h3>
    <p class="ask">${say("blocks.breakdown.request")}</p>
    <p class="cap">${say("ask.proposed")}</p>
    <div class="rows">${parts.join("")}</div>`;
}

export const progress = () =>
  `<h3>${say("orbit.progress")}</h3>
    <p class="streak"><b>12</b>${say("orbit.streak")}</p>
    <div class="line"><span class="flake">${icon("snow", 28)}</span><div><h4>${say("orbit.freezes")} · <span data-say="freeze">2</span></h4><p class="cap">${say("orbit.repair")}</p></div></div>`;

export function goal() {
  const { target, progress: days, linkedHabitCount: count } = exampleGoal;
  const title = say("blocks.goal.title");
  return `<div class="goal-top"><h3>${title}</h3><p class="cap">${say("blocks.goal.linked", { count })}</p></div>
    <p class="figure" data-say="goal">${say("g.days", { a: days })}</p>
    <div class="track" role="progressbar" aria-valuemin="0" aria-valuemax="${target}" aria-valuenow="${days}" aria-label="${title}"><i></i></div>`;
}

export function awards() {
  const rows = (["orbit.firstWeek", "orbit.firstHabit"] as const).map(
    (name, i) =>
      `<div class="line award" data-award="${i}"><span class="tick">${icon("check", 18)}</span><div><b>${say(name)}</b><p class="cap">${say("orbit.earned")}</p></div></div>`,
  );
  return `<div class="line"><span class="flake">${icon("cup", 28)}</span><h3>${say("orbit.achievements")}</h3></div>
    ${rows.join("")}
    <p class="cap">${say("orbit.wrapped")}</p>`;
}

const phone = (place: "one" | "two" | "three", head: string, body: string, foot = "") =>
  `<div class="device ${place}"><u class="pin top"></u><div class="glass"><div class="screen"><div class="status"><span>9:41</span><span>${icon("signal", 13)}${icon("wifi", 13)}${icon("battery", 16)}</span></div><div class="phone-head">${head}</div><div class="phone-body">${body}</div>${foot}<u class="home"></u></div></div></div>`;

function habits() {
  const rows = [
    { emoji: "💧", name: say("product.water"), note: "08:00", done: true },
    { emoji: "🧘", name: say("product.stretch"), note: say("product.done"), done: true },
    { emoji: "🚶", name: say("product.walk"), note: "18:00" },
    { emoji: "📖", name: say("product.read"), note: say("product.todo") },
    { emoji: "🏃", name: say("product.run"), note: say("blocks.goal.days", { days: 7 }) },
  ];
  return rows
    .map(
      ({ emoji, name, note, done }, i) =>
        `<div class="habit${done ? " done" : ""}" data-habit="${i}"><u class="pin"></u><span class="emoji">${emoji}</span><span><b>${name}</b><small class="cap">${note}</small></span><span class="tick">${icon("check", 16)}</span></div>`,
    )
    .join("");
}

export function phones() {
  const today = `<div class="pager">${icon("left")}<div><b>${say("product.today")}</b><p class="cap mono">${written(TODAY, { day: "numeric", month: "long" })}</p></div>${icon("right")}</div>`;
  const chat = `<p class="ask">${say("hero.week.request")}</p><div class="card">${metrics(6, false)}</div>`;
  const composer = `<div class="write"><span>${say("composer")}</span><i>${icon("up")}</i></div>`;
  return [
    phone("one", today, `<p class="tip">${face}${say("today.ai")}</p>${habits()}`),
    phone("two", `${face}<b translate="no">Orbit</b>`, chat, composer),
    phone(
      "three",
      `<b>${say("product.calendar")}</b>`,
      `<div class="card">${month({ pressable: false })}</div>`,
    ),
  ].join("");
}

/** Each card and the phones as the build draws them, before a visitor or a scene picks a day. */
export const firstMarkup = {
  week: () => week(6),
  month: () => month(),
  metrics: () => metrics(6),
  breakdown,
  progress,
  goal,
  awards,
  phones,
};

export type CardName = keyof typeof firstMarkup;
