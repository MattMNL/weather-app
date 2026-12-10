// ESLint flat config for the legacy code. Run with `npm run lint` (npx eslint@10).
// ESLint is deliberately not a devDependency: `npm install` on this 2017 node_modules
// prunes hand-installed Gulp plugins. Because @eslint/js isn't installed, its v10
// "recommended" rule set is listed inline.
const recommended = [
  'constructor-super', 'for-direction', 'getter-return', 'no-async-promise-executor',
  'no-case-declarations', 'no-class-assign', 'no-compare-neg-zero', 'no-cond-assign',
  'no-const-assign', 'no-constant-binary-expression', 'no-constant-condition',
  'no-control-regex', 'no-debugger', 'no-delete-var', 'no-dupe-args', 'no-dupe-class-members',
  'no-dupe-else-if', 'no-dupe-keys', 'no-duplicate-case', 'no-empty', 'no-empty-character-class',
  'no-empty-pattern', 'no-empty-static-block', 'no-ex-assign', 'no-extra-boolean-cast',
  'no-fallthrough', 'no-func-assign', 'no-global-assign', 'no-import-assign', 'no-invalid-regexp',
  'no-irregular-whitespace', 'no-loss-of-precision', 'no-misleading-character-class',
  'no-new-native-nonconstructor', 'no-nonoctal-decimal-escape', 'no-obj-calls', 'no-octal',
  'no-prototype-builtins', 'no-redeclare', 'no-regex-spaces', 'no-self-assign', 'no-setter-return',
  'no-shadow-restricted-names', 'no-sparse-arrays', 'no-this-before-super', 'no-unassigned-vars',
  'no-undef', 'no-unexpected-multiline', 'no-unreachable', 'no-unsafe-finally', 'no-unsafe-negation',
  'no-unsafe-optional-chaining', 'no-unused-labels', 'no-unused-private-class-members',
  'no-unused-vars', 'no-useless-assignment', 'no-useless-backreference', 'no-useless-catch',
  'no-useless-escape', 'no-with', 'preserve-caught-error', 'require-yield', 'use-isnan',
  'valid-typeof',
];

const rules = {
  ...Object.fromEntries(recommended.map((rule) => [rule, 'error'])),
  strict: ['error', 'function'], // every file is an IIFE with 'use strict'
};

export default [
  { ignores: ['build/', 'bower_components/', 'node_modules/'] },
  {
    // Browser code: ES5 plus template literals, concatenated by Gulp (no modules).
    files: ['js/**/*.js'],
    languageOptions: {
      ecmaVersion: 2015,
      sourceType: 'script',
      globals: { angular: 'readonly', window: 'readonly', document: 'readonly', console: 'readonly' },
    },
    rules,
  },
  {
    files: ['gulpfile.js'],
    languageOptions: {
      ecmaVersion: 2015,
      sourceType: 'script',
      globals: { require: 'readonly', process: 'readonly', console: 'readonly', __dirname: 'readonly' },
    },
    rules,
  },
];
