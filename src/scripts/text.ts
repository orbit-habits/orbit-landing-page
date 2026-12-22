import { priceTexts } from "../config/pricing-copy";
import {
  pageTranslations,
  waitlistTranslations,
  type Language,
  type TranslationKey,
} from "../i18n/translations";

export type TextKey = TranslationKey | keyof ReturnType<typeof priceTexts>;

const texts: Record<Language, Partial<Record<TextKey, string>>> = {
  en: { ...pageTranslations.en, ...priceTexts("en") },
  "pt-BR": { ...pageTranslations["pt-BR"], ...priceTexts("pt-BR") },
};

/** Adds the texts of one page or of one build to the texts that every page has. */
export function register(more: Record<Language, Partial<Record<TextKey, string>>>) {
  Object.assign(texts.en, more.en);
  Object.assign(texts["pt-BR"], more["pt-BR"]);
}

if (!import.meta.env.PUBLIC_IOS_APP_STORE_URL) register(waitlistTranslations);

/** True when the page has this text now. The texts of one page arrive after the texts of every page. */
export const has = (key: TextKey) => texts[page.lang][key] !== undefined;

/** The language that the page speaks now. The build speaks English. */
export const page: { lang: Language } = { lang: "en" };

/** One text in the language of the page. Each value replaces its `{name}`. */
export function say(key: TextKey, values: Record<string, string | number> = {}) {
  const template = texts[page.lang][key];
  if (template === undefined) throw new Error(`This page did not register the text "${key}"`);
  return Object.entries(values).reduce(
    (text, [name, value]) => text.replace(`{${name}}`, String(value)),
    template,
  );
}

/** The lines of a title and its words, each in its own element, so that the words can move one by one. */
export function titleMarkup(text: string) {
  const word = (letters: string) => `<span class="w">${letters}</span>`;
  return text
    .split("|")
    .map((line) => `<span>${line.split(" ").map(word).join(" ")}</span>`)
    .join(" ");
}
