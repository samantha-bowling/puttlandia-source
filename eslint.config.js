import pluginJs from "@eslint/js";
import pluginReactHooks from "eslint-plugin-react-hooks";
import globals from "globals";

export default [
  {
    // models/ and public/models/: the owner's own models, made outside this codebase (docs/models/), checked by
    // tests/own-models.test.js rather than linted.
    ignores: ["node_modules", "dist", ".wrangler", ".tanstack", "src/routeTree.gen.ts", "src/components/ui/**", "public/vendor/**", "models/**", "public/models/**"],
  },
  pluginJs.configs.recommended,
  {
    files: ["**/*.{js,jsx}"],
    languageOptions: {
      globals: { ...globals.browser, ...globals.node },
      parserOptions: { ecmaVersion: "latest", sourceType: "module", ecmaFeatures: { jsx: true } },
    },
    plugins: { "react-hooks": pluginReactHooks },
    rules: {
      "react-hooks/rules-of-hooks": "error",
      "no-unused-vars": ["warn", { argsIgnorePattern: "^_", varsIgnorePattern: "^_" }],
      // Browser globals with everyday names: a variable that was meant to be passed in but was not would quietly
      // read the window's instead (window.status is "", so a "status" prop left out hid the HUD). Write
      // window.<name> where the browser's is really meant.
      "no-restricted-globals": ["error", "status", "name", "event", "parent", "top", "length", "origin", "open", "close", "closed", "opener", "frames", "external", "screen", "find", "print", "stop", "blur", "focus", "scroll", "onerror"],
    },
  },
];
