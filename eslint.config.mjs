import js from "@eslint/js";
import react from "eslint-plugin-react";
import reactHooks from "eslint-plugin-react-hooks";
import { defineConfig } from "eslint/config";
import globals from "globals";
import tseslint from "typescript-eslint";

export default defineConfig(
    {
        ignores: [
            "node_modules/**",
            ".expo/**",
            "dist/**",
            "coverage/**",
            "android/**",
            "ios/**",
        ],
    },

    js.configs.recommended,
    tseslint.configs.recommended,

    {
        files: ["**/*.{js,jsx,ts,tsx}"],

        languageOptions: {
            ecmaVersion: "latest",
            sourceType: "module",
            globals: {
                ...globals.es2021,
                ...globals.node,
                __DEV__: "readonly",
            },
        },

        plugins: {
            react,
            "react-hooks": reactHooks,
        },

        settings: {
            react: {
                version: "detect",
            },
        },

        rules: {
            ...react.configs.flat.recommended.rules,
            ...reactHooks.configs.recommended.rules,

            "no-unused-vars": "off",

            "@typescript-eslint/no-unused-vars": [
                "warn",
                {
                    argsIgnorePattern: "^_",
                    varsIgnorePattern: "^_",
                },
            ],
            "react/react-in-jsx-scope": "off",
            "react/jsx-uses-react": "off",
            "react/no-unescaped-entities": "off",
            "react/prop-types": "off",
            "react/display-name": "off",
            "@typescript-eslint/no-require-imports": "off",
            "no-empty-pattern": "off",
            "react-hooks/immutability": "off",
            "react-hooks/set-state-in-effect": "warn",
            "react-hooks/refs": "warn",
            "react-hooks/purity": "warn",
            "react-hooks/preserve-manual-memoization": "warn",
            "@typescript-eslint/no-explicit-any": "off",
        },
    }
);
