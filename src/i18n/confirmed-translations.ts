import type { Language } from "./translations";

const en = {
  "meta.confirmed": "Waitlist confirmation | Orbit",
  "waitlistConfirmed.ok.title": "You are on the list",
  "waitlistConfirmed.ok.body":
    "Your email is confirmed. We will let you know when Orbit is available on iPhone.",
  "waitlistConfirmed.invalid.title": "This link has expired",
  "waitlistConfirmed.invalid.body":
    "Your confirmation link is invalid or has expired. Join the waitlist again to get a new link.",
  "waitlistConfirmed.cta": "Open Orbit",
  "waitlistConfirmed.retry": "Join waitlist",
};

export type ConfirmedTranslationKey = keyof typeof en;

const ptBR: Record<ConfirmedTranslationKey, string> = {
  "meta.confirmed": "Confirmação da lista | Orbit",
  "waitlistConfirmed.ok.title": "Você está na lista",
  "waitlistConfirmed.ok.body":
    "Seu email está confirmado. Vamos avisar quando o Orbit estiver disponível no iPhone.",
  "waitlistConfirmed.invalid.title": "Este link expirou",
  "waitlistConfirmed.invalid.body":
    "Seu link de confirmação é inválido ou expirou. Entre na lista de novo para receber outro link.",
  "waitlistConfirmed.cta": "Abrir Orbit",
  "waitlistConfirmed.retry": "Tentar novamente",
};

export const confirmedTranslations: Record<Language, Record<ConfirmedTranslationKey, string>> = {
  en,
  "pt-BR": ptBR,
};
