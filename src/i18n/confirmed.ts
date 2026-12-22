const confirmedEn = {
  "meta.confirmed": "Waitlist confirmation | Orbit",
  "waitlistConfirmed.ok.title": "You are|on the list",
  "waitlistConfirmed.ok.body":
    "Your email is confirmed. We will let you know when Orbit is available on iPhone.",
  "waitlistConfirmed.ok.bodyStore": "Your email is confirmed. Orbit is on the App Store now.",
  "waitlistConfirmed.cta": "Open Orbit",
  "waitlistConfirmed.invalid.title": "This link|has expired",
  "waitlistConfirmed.invalid.body":
    "Your confirmation link is invalid or has expired. Join the waitlist again to get a new link.",
  "waitlistConfirmed.invalid.bodyStore":
    "Your confirmation link is invalid or has expired. Orbit is on the App Store now, so you do not need a new link.",
  "waitlistConfirmed.retry": "Join waitlist",
  "waitlistConfirmed.retryStore": "Download Orbit",
};

const confirmedPt: Record<keyof typeof confirmedEn, string> = {
  "meta.confirmed": "Confirmação da lista | Orbit",
  "waitlistConfirmed.ok.title": "Você está|na lista",
  "waitlistConfirmed.ok.body":
    "Seu email está confirmado. Vamos avisar quando o Orbit estiver disponível no iPhone.",
  "waitlistConfirmed.ok.bodyStore": "Seu email está confirmado. O Orbit já está na App Store.",
  "waitlistConfirmed.cta": "Abrir Orbit",
  "waitlistConfirmed.invalid.title": "Este link|expirou",
  "waitlistConfirmed.invalid.body":
    "Seu link de confirmação é inválido ou expirou. Entre na lista de novo para receber outro link.",
  "waitlistConfirmed.invalid.bodyStore":
    "Seu link de confirmação é inválido ou expirou. O Orbit já está na App Store, então você não precisa de outro link.",
  "waitlistConfirmed.retry": "Tentar novamente",
  "waitlistConfirmed.retryStore": "Baixar o Orbit",
};

/** The texts of the page that confirms a place on the list. Only that page loads them. */
export const confirmedTranslations = { en: confirmedEn, "pt-BR": confirmedPt };
