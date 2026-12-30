import nextPlugin from "@next/eslint-plugin-next";
import eslintPluginPrettierRecommended from "eslint-plugin-prettier/recommended";
import reactHooksPlugin from "eslint-plugin-react-hooks";
import testingLibrary from "eslint-plugin-testing-library";
import tseslint from "typescript-eslint";

const studioBoundary = {
  regex:
    "^(?:@mui|@emotion|@base-ui|@base-ui-components)/|(?:^|/)(?:shared/(?:ui|hooks)|themes)(?:/index)?$",
  message:
    "Use CSS Modules and direct, server-safe imports on Studio surfaces. Import controls from #/shared/ui/studio/Controls.",
};
const eslintConfig = [
  // Global ignores - must be a separate config object
  {
    ignores: [
      ".eslintrc.js",
      "jest.config.cjs",
      "jest.setup.mjs",
      "**/*.worker.js",
      "**/dist/**",
      "**/coverage/**",
      "public/generated/monaco/**",
      "src/graphql/generated/**",
      "src/server/db/generated/**",
      ".next/**",
      "node_modules/**",
      "next-env.d.ts",
    ],
  },
  // TypeScript ESLint recommended configs
  ...tseslint.configs.recommended,
  // Base config for all TypeScript/JavaScript files
  {
    files: ["**/*.{js,jsx,ts,tsx,mjs,cjs}"],
    plugins: {
      "@next/next": nextPlugin,
      "react-hooks": reactHooksPlugin,
    },
    rules: {
      ...nextPlugin.configs.recommended.rules,
      ...nextPlugin.configs["core-web-vitals"].rules,
      ...reactHooksPlugin.configs.recommended.rules,
      "react-hooks/rules-of-hooks": "error",
      "react-hooks/exhaustive-deps": "error",
      "@typescript-eslint/no-explicit-any": "warn",
      "@typescript-eslint/consistent-type-imports": [
        "error",
        {
          prefer: "type-imports",
          fixStyle: "inline-type-imports",
        },
      ],
      "@typescript-eslint/no-unused-expressions": "error",
      "@typescript-eslint/no-unused-vars": [
        "error",
        {
          argsIgnorePattern: "^_",
          varsIgnorePattern: "^_",
          caughtErrorsIgnorePattern: "^_",
        },
      ],
      "@typescript-eslint/no-empty-object-type": "off",
      "no-unused-vars": "off", // Turn off base rule as it conflicts with @typescript-eslint/no-unused-vars
      // Forbid one-letter variable/parameter/catch names (see .cursor/rules/no-one-letter-identifiers.mdc).
      // "_" is allowed as an intentional discard (e.g. map((_, index) => ...)). i/j/k are allowed for classic for-loop indices only.
      // Object property keys are not checked.
      "id-length": [
        "error",
        {
          min: 2,
          exceptions: ["_", "i", "j", "k", "x", "y", "z"],
          properties: "never",
        },
      ],
      "no-restricted-syntax": [
        "error",
        {
          selector:
            'MemberExpression[object.name="React"][property.name=/^use([A-Z]|$)/]',
          message:
            'Import hooks from "react" and call them directly (e.g. useEffect), not React.useEffect.',
        },
      ],
      "no-restricted-properties": [
        "error",
        {
          object: "window",
          property: "setTimeout",
          message: "Use setTimeout(...) instead of window.setTimeout(...).",
        },
        {
          object: "window",
          property: "clearTimeout",
          message: "Use clearTimeout(...) instead of window.clearTimeout(...).",
        },
        {
          object: "window",
          property: "setInterval",
          message: "Use setInterval(...) instead of window.setInterval(...).",
        },
        {
          object: "window",
          property: "clearInterval",
          message:
            "Use clearInterval(...) instead of window.clearInterval(...).",
        },
      ],
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            {
              group: ["^@mui/material$", "^@mui/icons-material$"],
              message:
                "Import from specific files to avoid loading entire package. Use '@mui/material/Button' instead of '@mui/material' or '@mui/icons-material/Close' instead of '@mui/icons-material'.",
            },
          ],
        },
      ],
    },
  },
  {
    files: [
      "src/features/playground/ui/*.tsx",
      "src/features/playground/hooks/usePlaygroundMobileLayout.ts",
      "src/shared/hooks/{useMediaMatch,useMobileLayout}.ts",
      "src/shared/ui/atoms/{LoadingSkeletonOverlay,ResizeHandle}.tsx",
      "src/shared/ui/templates/PanelWrapper.tsx",
      "src/shared/ui/templates/SplitPanelsLayout/*.tsx",
      "src/features/playground/ui/__tests__/MobilePhaseNavBar.test.tsx",
      "src/features/studio/**/*.{js,ts,tsx}",
      "src/features/homePage/ui/studio/**/*.{ts,tsx}",
      "src/features/sandbox/**/*.{ts,tsx}",
    ],
    rules: {
      "no-restricted-imports": ["error", { patterns: [studioBoundary] }],
    },
  },
  {
    files: [
      "src/shared/design-system/**/*.{ts,tsx,js}",
      "src/shared/ui/studio/**/*.{ts,tsx,js}",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          patterns: [
            studioBoundary,
            {
              group: [
                "#/features/**",
                "**/features/**",
                "#/store",
                "**/store/**",
                "**/trpc/**",
                "@trpc/**",
                "three",
                "three/**",
                "@react-three/**",
                "@monaco-editor/**",
                "monaco-editor",
                "next-auth/**",
              ],
              message:
                "Keep shared UI independent of the app, renderer and editor. Pass values as props.",
            },
          ],
        },
      ],
    },
  },
  // TypeScript-specific config with parser options
  {
    files: ["**/*.{ts,tsx}"],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        project: "./tsconfig.json",
        ecmaVersion: "latest",
        sourceType: "module",
      },
    },
  },
  // Testing Library rules for Vitest/RTL test files (not Playwright e2e)
  {
    files: ["**/__tests__/**/*.[jt]s?(x)", "**/?(*.)+(spec|test).[jt]s?(x)"],
    ignores: ["e2e/**"],
    plugins: {
      "testing-library": testingLibrary,
    },
    rules: {
      ...testingLibrary.configs.react.rules,
    },
  },
  // Last: Prettier as ESLint rule + disable conflicting formatting rules
  eslintPluginPrettierRecommended,
];

export default eslintConfig;
