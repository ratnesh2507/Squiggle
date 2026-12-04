import js from "@eslint/js";
import globals from "globals";
import reactHooks from "eslint-plugin-react-hooks";
import reactRefresh from "eslint-plugin-react-refresh";
import tseslint from "typescript-eslint";
import { defineConfig, globalIgnores } from "eslint/config";

// Layering: a folder may only import from folders BELOW it.
//
//   types, constants, utils
//   math, elements          (pure: no store, no DOM-owning code)
//   store
//   canvas, share, storage, export
//   commands
//   hooks, components
//   App, main
//
// Each entry lists the folders that the key folder must NOT import.
const FORBIDDEN = {
  utils: [
    "math",
    "elements",
    "store",
    "canvas",
    "share",
    "storage",
    "export",
    "commands",
    "hooks",
    "components",
  ],
  math: [
    "elements",
    "store",
    "canvas",
    "share",
    "storage",
    "export",
    "commands",
    "hooks",
    "components",
  ],
  elements: [
    "store",
    "canvas",
    "share",
    "storage",
    "export",
    "commands",
    "hooks",
    "components",
  ],
  store: [
    "canvas",
    "share",
    "storage",
    "export",
    "commands",
    "hooks",
    "components",
  ],
  canvas: ["share", "storage", "export", "commands", "hooks", "components"],
  share: ["canvas", "export", "commands", "hooks", "components"],
  storage: ["canvas", "export", "commands", "hooks", "components"],
  export: ["commands", "hooks", "components"],
  commands: ["hooks", "components"],
  hooks: ["components"],
};

// math may use elements' types only through ../types, so `elements` is forbidden there,
// but math/handles & friends never needed it. (elements -> math is allowed.)

const layering = Object.entries(FORBIDDEN).map(([folder, banned]) => ({
  files: [`src/${folder}/**/*.{ts,tsx}`],
  ignores: [`src/**/*.test.ts`],
  rules: {
    "no-restricted-imports": [
      "error",
      {
        patterns: banned.map((b) => ({
          group: [`**/${b}`, `**/${b}/**`],
          message: `src/${folder} must not import from src/${b} (see the layering note in eslint.config.js).`,
        })),
      },
    ],
  },
}));

export default defineConfig([
  globalIgnores(["dist"]),
  {
    files: ["**/*.{ts,tsx}"],
    extends: [
      js.configs.recommended,
      tseslint.configs.recommended,
      reactHooks.configs.flat.recommended,
      reactRefresh.configs.vite,
    ],
    languageOptions: {
      globals: globals.browser,
    },
  },
  ...layering,
]);
