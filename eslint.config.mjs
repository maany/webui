import { FlatCompat } from '@eslint/eslintrc';
import js from '@eslint/js';
import tsparser from '@typescript-eslint/parser';
import globals from 'globals';
import { fileURLToPath } from 'url';
import path from 'path';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const compat = new FlatCompat({
  baseDirectory: __dirname,
});

// sdk-ai boundary (src/lib/sdk-ai/README.md). Warn for now; the refactor switches it to error once nothing breaks it.
const SDK_AI_BOUNDARY_LEVEL = 'warn';
const sdkAiAppImports = {
  group: [
    '@/lib/core',
    '@/lib/core/*',
    '@/lib/infrastructure',
    '@/lib/infrastructure/*',
    '@/lib/sdk',
    '@/lib/sdk/*',
    '@/component-library',
    '@/component-library/*',
    '@/app',
    '@/app/*',
  ],
  message: 'sdk-ai must not depend on the app. Inject what it needs through AssistantIdentity or a port.',
};
const sdkAiRelativeAppImports = {
  regex: '^(\\.\\./)+(lib/)?(core|infrastructure|sdk|component-library|app)(/|$)',
  message: sdkAiAppImports.message,
};
const sdkAiFrameworkImports = {
  group: ['next', 'next/*', 'react', 'react/*', 'react-dom', 'react-dom/*', 'server-only'],
  message: 'sdk-ai is framework-free. Keep React and Next.js code in the app.',
};
const sdkAiServerImports = {
  regex: '^(@/lib/sdk-ai/|\\./|(\\.\\./)+)server(/|$)',
  message: 'sdk-ai/server is Node-only: import it only from src/app/api or src/lib/infrastructure.',
};
const sdkAiBrowserImports = {
  regex: '^(@/lib/sdk-ai/|\\./|(\\.\\./)+)browser(/|$)',
  message: 'sdk-ai/browser is browser-only: sdk-ai/server must not import it.',
};
const restrictImports = patterns => ({ 'no-restricted-imports': [SDK_AI_BOUNDARY_LEVEL, { patterns }] });

export default [
  {
    ignores: [
      'build/',
      '.next/',
      'out/',
      'node_modules/',
      'coverage/',
      '*.log',
      '.DS_Store',
      'public/**/*.js', // Web workers and service workers
      'test/**/*', // Test files (can be linted separately)
      'tools/**/*', // Build tools
      '.storybook/**/*', // Storybook config
      '.claude/**/*',
      'pages-api-backup/**/*', // Backup API files
    ],
  },
  js.configs.recommended,
  ...compat.extends('plugin:@typescript-eslint/recommended'),
  ...compat.extends('plugin:react/recommended'),
  ...compat.extends('plugin:react-hooks/recommended'),
  ...compat.extends('plugin:@next/next/recommended'),
  ...compat.extends('plugin:jsx-a11y/recommended'),
  {
    files: ['**/*.{js,mjs,cjs,jsx,ts,tsx}'],
    languageOptions: {
      parser: tsparser,
      parserOptions: {
        ecmaVersion: 'latest',
        sourceType: 'module',
        ecmaFeatures: {
          jsx: true,
        },
      },
      globals: {
        ...globals.browser,
        ...globals.node,
        ...globals.es2021,
        React: 'readonly',
        JSX: 'readonly',
      },
    },
    settings: {
      react: {
        version: 'detect',
      },
    },
    rules: {
      'react/react-in-jsx-scope': 'off',
      'react/prop-types': 'off',
      '@typescript-eslint/no-explicit-any': 'warn',
      '@typescript-eslint/no-unused-vars': 'warn',
      '@typescript-eslint/triple-slash-reference': 'off',
      // Convert high-volume errors to warnings for gradual cleanup
      '@typescript-eslint/no-empty-object-type': 'warn',
      '@typescript-eslint/no-require-imports': 'off', // Allow CommonJS in config files
      '@typescript-eslint/no-unused-expressions': 'warn', // Warn instead of error
      'no-empty': 'warn', // Warn on empty blocks
      'prefer-const': 'warn', // Warn instead of error
      'no-case-declarations': 'warn', // Warn on case declarations
    },
  },
  // sdk-ai boundary. Each block lists every pattern for its files: a later block replaces the rule options of an earlier one.
  {
    files: ['src/**/*.{js,jsx,ts,tsx}'],
    ignores: ['src/app/api/**', 'src/lib/infrastructure/**', 'src/lib/sdk-ai/**'],
    rules: restrictImports([{ ...sdkAiServerImports, regex: '^@/lib/sdk-ai/server(/|$)' }]),
  },
  {
    files: ['src/lib/sdk-ai/**/*.{js,jsx,ts,tsx}'],
    ignores: ['src/lib/sdk-ai/browser/**', 'src/lib/sdk-ai/server/**'],
    rules: restrictImports([sdkAiAppImports, sdkAiRelativeAppImports, sdkAiFrameworkImports, sdkAiServerImports]),
  },
  {
    files: ['src/lib/sdk-ai/browser/**/*.{js,jsx,ts,tsx}'],
    rules: restrictImports([sdkAiAppImports, sdkAiRelativeAppImports, sdkAiFrameworkImports, sdkAiServerImports]),
  },
  {
    files: ['src/lib/sdk-ai/server/**/*.{js,jsx,ts,tsx}'],
    rules: restrictImports([sdkAiAppImports, sdkAiRelativeAppImports, sdkAiFrameworkImports, sdkAiBrowserImports]),
  },
  // Override for Storybook files - allow hooks in render functions and unescaped entities
  {
    files: ['**/*.stories.tsx', '**/*.stories.ts'],
    rules: {
      'react-hooks/rules-of-hooks': 'off',
      'react-hooks/exhaustive-deps': 'off',
      'react/no-unescaped-entities': 'off',
    },
  },
];
