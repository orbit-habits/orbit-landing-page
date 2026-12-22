import { offersFor } from "../config/pricing";
import { LANGUAGES, type Language } from "../i18n/translations";
import { has, page, register, say, titleMarkup, type TextKey } from "./text";

const COOKIE_KEY = "orbit_lang";

const isLanguage = (value: string): value is Language =>
  (LANGUAGES as readonly string[]).includes(value);

export function getLang(): Language {
  const cookie = document.cookie.split("; ").find((entry) => entry.startsWith(`${COOKIE_KEY}=`));
  const stored = cookie?.split("=")[1];
  if (stored && isLanguage(stored)) return stored;
  return navigator.language.startsWith("pt") ? "pt-BR" : "en";
}

function remember(lang: Language) {
  document.cookie = `${COOKIE_KEY}=${lang}; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Lax; Secure`;
}

const each = (attribute: string, change: (element: HTMLElement, key: TextKey) => void) =>
  document.querySelectorAll<HTMLElement>(`[${attribute}]`).forEach((element) => {
    const key = element.getAttribute(attribute) as TextKey;
    if (has(key)) change(element, key);
  });

function translateStructuredData() {
  const script = document.querySelector('script[type="application/ld+json"]');
  if (!script) return;
  const data = JSON.parse(script.textContent || "{}");
  for (const entry of data["@graph"] ?? []) {
    if (!entry.offers) continue;
    entry.offers = offersFor(page.lang);
    entry.description = say("meta.description");
  }
  script.textContent = JSON.stringify(data);
}

function speak(lang: Language) {
  page.lang = lang;
  document.documentElement.lang = lang;
  each("data-t", (element, key) => {
    if (/^H[12]$/.test(element.tagName)) element.innerHTML = titleMarkup(say(key));
    else element.textContent = say(key);
  });
  each("data-label", (element, key) => element.setAttribute("aria-label", say(key)));
  each("data-hint", (element, key) => element.setAttribute("placeholder", say(key)));
  each("data-content", (element, key) => element.setAttribute("content", say(key)));
  translateStructuredData();
}

const first = getLang();
remember(first);
if (document.documentElement.lang !== first) speak(first);

/** Adds the texts of one page, and speaks them when the page does not speak the language of the build. */
export function addTexts(more: Parameters<typeof register>[0]) {
  register(more);
  if (document.documentElement.lang !== "en") speak(page.lang);
}

document.getElementById("lang")?.addEventListener("click", () => {
  speak(page.lang === "en" ? "pt-BR" : "en");
  remember(page.lang);
  window.dispatchEvent(new CustomEvent("orbit:language-changed"));
});
