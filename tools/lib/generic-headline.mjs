export const HEADLINE_KEYS = ["hero.title"];
export const TITLE_KEYS = ["meta.title"];

export const GENERIC_HEADLINES = [
  /\ball[\s-]*in[\s-]*one\b/i,
  /\bone[\s-]stop\b/i,
  /\b(?:complete|full|total|ultimate|smart|powerful)\s+(?:system|solution|platform|tool|app|suite|toolkit)\b/i,
  /\bproductivity\s+(?:app|tool|platform|system|assistant)\b/i,
  /\bhabit\s+(?:tracker|tracking|app|builder)\b/i,
  /\bai[\s-]*powered\b/i,
  /\bbuild\s+better\s+habits\b/i,
  /\b(?:personal|daily|digital)\s+(?:assistant|companion|coach|planner)\b/i,
  /^(?:an?|the)\s+(?:\w+\s+){0,3}(?:app|tool|platform|system|tracker|planner|solution)\b/i,
  /\btudo\s+em\s+um\b/i,
  /\b(?:sistema|solução|plataforma|ferramenta)\s+(?:completo|completa|inteligente|poderosa?)\b/i,
  /\b(?:app|aplicativo|ferramenta)\s+de\s+(?:produtividade|hábitos|gestão)\b/i,
  /\bsistema\s+de\s+gestão\b/i,
  /\bacompanhe\s+seus\s+hábitos\b/i,
  /\bcrie\s+hábitos\s+melhores\b/i,
];

export const MIN_HEADLINE_WORDS = 4;

export const genericHeadlineFindings = (text) => {
  const findings = [];
  for (const pattern of GENERIC_HEADLINES) {
    const hit = pattern.exec(text);
    if (hit) findings.push(`generic phrase "${hit[0]}"`);
  }
  if (text.split(/\s+/).filter(Boolean).length < MIN_HEADLINE_WORDS)
    findings.push(`fewer than ${MIN_HEADLINE_WORDS} words`);
  return findings;
};

export const headlineText = (key, value) =>
  TITLE_KEYS.includes(key) ? value.replace(/^Orbit\s*\|\s*/, "") : value;
