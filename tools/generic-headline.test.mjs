import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  HEADLINE_KEYS,
  TITLE_KEYS,
  genericHeadlineFindings,
  headlineText,
} from "./lib/generic-headline.mjs";

const source = readFileSync(new URL("../src/i18n/translations.ts", import.meta.url), "utf8");
const valueOf = (table, key) => {
  const start = source.indexOf(`const ${table}`);
  const match = new RegExp(`"${key.replace(".", "\\.")}":\\s*"((?:[^"\\\\]|\\\\.)*)"`).exec(
    source.slice(start),
  );
  assert.ok(match, `${table} has no ${key}`);
  return match[1];
};

const GENERIC = [
  "All-in-one habit app for your routine",
  "A complete system for your daily habits",
  "The productivity app that does it all",
  "An AI-powered habit tracker",
  "Build better habits with AI",
  "Your personal assistant for every day",
  "Ferramenta all in one para seu consultório",
  "Sistema completo de gestão de treinos",
  "Tudo em um só lugar para sua rotina",
  "Acompanhe seus hábitos com IA",
  "Habits made simple",
];

const SPECIFIC = [
  "Fell off your routine? Start again in one sentence.",
  "Perdeu o fio da rotina? Recomece com uma frase.",
  "Entenda realmente o que você está lendo na Bíblia",
  "O enxoval do seu bebê, sem exageros.",
];

test("a generic product phrase fails the headline check", () => {
  for (const text of GENERIC)
    assert.ok(genericHeadlineFindings(text).length > 0, `${text} must fail`);
});

test("a headline with a pain and a promise passes the headline check", () => {
  for (const text of SPECIFIC)
    assert.deepEqual(genericHeadlineFindings(text), [], `${text} must pass`);
});

test("the shipped hero and meta titles pass the headline check in both languages", () => {
  for (const table of ["en", "ptBR"])
    for (const key of [...HEADLINE_KEYS, ...TITLE_KEYS])
      assert.deepEqual(genericHeadlineFindings(headlineText(key, valueOf(table, key))), [], key);
});
