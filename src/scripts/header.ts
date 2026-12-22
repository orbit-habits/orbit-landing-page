export {};

const HEADER_MIDDLE_PX = 44;
const TOP_PX = 24;
const FEET_OF_THE_PHONES = 0.52;

const header = document.getElementById("top");
const menu = document.getElementById("menu");
const burger = document.getElementById("burger");
const bands = [...document.querySelectorAll<HTMLElement>(".shot,footer")];
const phone = document.querySelector<HTMLElement>("#hero .two");

const isOpen = () => burger?.getAttribute("aria-expanded") === "true";

function isLight(band: HTMLElement) {
  if (band.id !== "hero") return band.classList.contains("light");
  const feet = (phone?.offsetHeight ?? 0) * FEET_OF_THE_PHONES;
  return band.getBoundingClientRect().bottom - feet < HEADER_MIDDLE_PX;
}

function dress() {
  const band =
    bands.findLast((one) => one.getBoundingClientRect().top <= HEADER_MIDDLE_PX) ?? bands[0];
  if (!header || !band) return;
  const light = isLight(band);
  header.classList.toggle("light", light);
  header.classList.toggle("dark", !light);
  header.classList.toggle("high", window.scrollY < TOP_PX && !isOpen());
}

function setMenu(open: boolean) {
  menu?.classList.toggle("open", open);
  burger?.setAttribute("aria-expanded", String(open));
  dress();
}

burger?.addEventListener("click", (event) => {
  setMenu(!isOpen());
  const byKeyboard = event.detail === 0;
  if (isOpen() && byKeyboard) menu?.querySelector("a")?.focus();
});
menu?.addEventListener("click", () => setMenu(false));
header?.addEventListener("focusout", ({ relatedTarget }) => {
  if (isOpen() && relatedTarget instanceof Node && !header.contains(relatedTarget)) setMenu(false);
});
document.addEventListener("keydown", ({ key }) => {
  if (key !== "Escape" || !isOpen()) return;
  setMenu(false);
  burger?.focus();
});
window.addEventListener("scroll", dress, { passive: true });
window.addEventListener("resize", dress);
dress();
