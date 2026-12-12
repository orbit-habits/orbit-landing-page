import { describe, it } from "node:test";
import { RuleTester } from "eslint";
import tseslint from "typescript-eslint";
import noSilentCatch from "./no-silent-catch.mjs";

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const tester = new RuleTester({
  languageOptions: { parser: tseslint.parser },
});
const rejected = (code) => ({ code, errors: [{ messageId: "silentCatch" }] });

const consentStore = `function storeConsentChoice(choice: ConsentChoice) {
  try {
    localStorage.setItem(CONSENT_STORAGE_KEY, choice);
  } catch {}
}`;

tester.run("no-silent-catch", noSilentCatch, {
  valid: [
    "try { run(); } catch { /* WHY: storage refused */ }",
    "try { run(); } catch (error) {\n  // WHY: storage refused\n}",
    "try { run(); } catch { return fallback; }",
    "try { run(); } catch { return null; }",
    "try { run(); } catch (error) { report(error); }",
    "load().catch(() => null);",
    "load().catch(() => fallback);",
    "load().catch(report);",
    "load().then(use, report);",
    "load().then(use, () => null);",
    "load().then(() => undefined);",
    "load().catch(() => { report(); });",
    "load().catch(() => /* WHY: refused */ undefined);",
    "load().catch(() => {\n  // WHY: refused\n});",
    "load().catch(() => { /* WHY: refused */ return; });",
    "load().catch(function () { return undefined; /* WHY: refused */ });",
    "load().then(use, () => /* WHY: refused */ void 0);",
    "load().then(() => {}, () => { /* WHY: refused */ });",
    "other.finally(() => {});",
  ],
  invalid: [
    rejected(consentStore),
    rejected("try { run(); } catch (error) {}"),
    rejected("try { run(); } catch { ; }"),
    rejected("load().catch(() => {});"),
    rejected("load().catch(() => { return; });"),
    rejected("load().catch(() => { return undefined; });"),
    rejected("load().catch(() => undefined);"),
    rejected("load().catch(() => void 0);"),
    rejected("load().catch(function () {});"),
    rejected("load().catch(function () { return; });"),
    rejected("load()['catch'](() => {});"),
    rejected("load().then(use, () => {});"),
    rejected("load().then(use, () => undefined);"),
    rejected("load().then(use, function () { return void 0; });"),
    {
      code: "a.catch(() => {}); try { run(); } catch {}",
      errors: [{ messageId: "silentCatch" }, { messageId: "silentCatch" }],
    },
  ],
});
