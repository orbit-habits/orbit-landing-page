import eslintPluginAstro from "eslint-plugin-astro";
import tseslint from "typescript-eslint";
import noComments from "./eslint-rules/no-comments.cjs";
import noConsole from "./eslint-rules/no-console.mjs";

export default [
  { ignores: ["dist/", ".astro/", "node_modules/"] },
  ...tseslint.configs.recommended,
  ...eslintPluginAstro.configs.recommended,
  {
    files: ["**/*.cjs"],
    rules: { "@typescript-eslint/no-require-imports": "off" },
  },
  {
    files: ["**/*.{ts,mjs,astro}"],
    plugins: { local: { rules: { "no-comments": noComments } } },
    rules: { "local/no-comments": "error" },
  },
  {
    files: ["src/**/*.{ts,astro}"],
    plugins: { production: { rules: { "no-console": noConsole } } },
    rules: { "production/no-console": "error" },
  },
  {
    files: ["tools/**"],
    rules: { "local/no-comments": "off" },
  },
];
