import "./i18n";
import { firstMarkup, metrics, month, TODAY, week, type CardName } from "./cards-markup";

const SCENE_WAIT_MS = 8000;

const chosen = { week: 6, metric: 6, turned: 0, day: -2 };
const markup: Record<CardName, () => string> = {
  ...firstMarkup,
  week: () => week(chosen.week),
  metrics: () => metrics(chosen.metric),
  month: () => month({ turned: chosen.turned, selected: chosen.day }),
};

const find = (name: CardName) => document.querySelector<HTMLElement>(`[data-card="${name}"]`);

function draw(name: CardName) {
  const card = find(name);
  if (card) card.innerHTML = markup[name]();
}

function drawAll() {
  for (const name of Object.keys(markup) as CardName[]) draw(name);
}

function chooseInPlace(name: "week" | "metric", value: number) {
  chosen[name] = value;
  const card = find(name === "week" ? "week" : "metrics");
  if (!card) return;
  const fresh = document.createElement("div");
  fresh.innerHTML = markup[name === "week" ? "week" : "metrics"]();
  card.querySelectorAll(".day,.bar").forEach((button, i) => {
    button.classList.toggle("picked", i === value);
    button.setAttribute("aria-pressed", String(i === value));
  });
  card.querySelectorAll<HTMLElement>("[data-say]").forEach((text) => {
    const next = fresh.querySelector(`[data-say="${text.dataset.say}"]`);
    if (next) text.textContent = next.textContent;
  });
}

let pressedAt = -Infinity;

/** A scene shows a day to the visitor. A press of the visitor wins for eight seconds. */
export function show(name: "week" | "metric", value: number) {
  if (performance.now() - pressedAt < SCENE_WAIT_MS || chosen[name] === value) return;
  chooseInPlace(name, value);
}

function redrawMonth(focus: string) {
  draw("month");
  find("month")?.querySelector<HTMLElement>(focus)?.focus({ preventScroll: true });
}

document.addEventListener("click", ({ target }) => {
  const button =
    target instanceof Element &&
    target.closest<HTMLElement>(
      "button[data-week],button[data-bar],button[data-day],button[data-turn]",
    );
  if (!button) return;
  pressedAt = performance.now();
  const { week: weekday, bar, day, turn } = button.dataset;
  if (weekday) chooseInPlace("week", Number(weekday));
  if (bar) chooseInPlace("metric", Number(bar));
  if (day) {
    chosen.day = Number(day);
    redrawMonth(`[data-day="${day}"]`);
  }
  if (turn) {
    chosen.turned += Number(turn);
    redrawMonth(`[data-turn="${turn}"]`);
  }
});

window.addEventListener("orbit:language-changed", drawAll);
const builtFor = find("month")?.dataset.today;
if (document.documentElement.lang !== "en" || builtFor !== TODAY.toDateString()) drawAll();
