import { pageTranslations } from "../i18n/translations";
import { formatPrice, plans, type PriceLanguage } from "./pricing";

function annualSavings(language: PriceLanguage) {
  const plan = plans[language];
  return String(Math.floor((1 - plan.yearly / (12 * plan.monthly)) * 100));
}

/** The texts of the plans that hold a number, in one language. */
export function priceTexts(language: PriceLanguage) {
  const copy = pageTranslations[language];
  const price = (template: string, period: Parameters<typeof formatPrice>[1]) =>
    template.replace("{price}", formatPrice(language, period));
  const saving = (template: string) => template.replace("{percent}", annualSavings(language));
  return {
    "price.free": formatPrice(language, "free"),
    "price.year": price(copy["pricing.day"], "dailyYearly"),
    "price.month": price(copy["pricing.day"], "dailyMonthly"),
    "bill.year": price(copy["pricing.billedYearly"], "yearly"),
    "bill.month": price(copy["pricing.billedMonthly"], "monthly"),
    "price.saving": saving(copy["pricing.savingShort"]),
    "price.annualLabel": saving(copy["pricing.annualLabel"]),
  };
}
