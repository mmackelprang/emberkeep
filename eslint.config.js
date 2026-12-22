import js from "@eslint/js";
import globals from "globals";
import tseslint from "typescript-eslint";

export default tseslint.config(
  { ignores: ["dist/", "coverage/", ".wrangler/", "worker-configuration.d.ts", "prototype/", "family/"] },
  js.configs.recommended,
  ...tseslint.configs.strict,
  {
    files: ["scripts/**/*.mjs"],
    languageOptions: { globals: globals.node },
  },
  {
    files: ["src/client/**/*.{ts,tsx}"],
    languageOptions: { globals: globals.browser },
  },
  {
    rules: {
      // Rule: render text as text. innerHTML is only for our own generated art (docs/RULES.md).
      "no-restricted-properties": [
        "error",
        { property: "innerHTML", message: "Render text as text. Only generated dragon/card art may use innerHTML, with an eslint-disable comment saying so." },
        { property: "outerHTML", message: "Render text as text." },
      ],
      "no-restricted-syntax": [
        "error",
        { selector: "JSXAttribute[name.name='dangerouslySetInnerHTML']", message: "Render text as text. Only generated art may do this, with an eslint-disable comment." },
      ],
    },
  },
);
