import { plan, talk } from "./page-signals";
import { say, type TextKey } from "./text";

type Period = typeof plan.period;

const LANDING_MS = 420;
const calm = window.matchMedia("(prefers-reduced-motion: reduce)");
const options = [...document.querySelectorAll<HTMLButtonElement>("[data-period]")];

function write(id: string, key: TextKey) {
  const element = document.getElementById(id);
  if (!element) return;
  element.dataset.t = key;
  element.textContent = say(key);
}

function showPrice() {
  write("price", `price.${plan.period}`);
  write("bill", `bill.${plan.period}`);
}

function pick(period: Period) {
  if (plan.period === period) return;
  plan.period = period;
  for (const option of options) {
    const active = option.dataset.period === period;
    option.setAttribute("aria-checked", String(active));
    option.tabIndex = active ? 0 : -1;
  }
  setTimeout(showPrice, calm.matches ? 0 : LANDING_MS);
  talk.dispatchEvent(new CustomEvent("plan"));
}

function nextIndex(key: string, index: number) {
  if (key === "ArrowRight" || key === "ArrowDown") return (index + 1) % options.length;
  if (key === "ArrowLeft" || key === "ArrowUp")
    return (index + options.length - 1) % options.length;
  if (key === "Home") return 0;
  if (key === "End") return options.length - 1;
}

options.forEach((option, index) => {
  option.addEventListener("click", () => pick(option.dataset.period as Period));
  option.addEventListener("keydown", (event) => {
    const next = nextIndex(event.key, index);
    if (next === undefined) return;
    event.preventDefault();
    options[next].click();
    options[next].focus();
  });
});
