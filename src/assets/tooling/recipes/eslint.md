# ESLint rules

## Activate ESLint rules

Requires ESLint v9+ with flat config (`eslint.config.mjs`).

1. Install ESLint and Prettier (if not already present):

```
npm install --save-dev eslint @eslint/js prettier eslint-plugin-prettier eslint-config-prettier
```

2. Import `sdgIgnores`, `sdgEslintConfig` and `sdgTestConfig` (the test-file rules) from the snippet and add them **after** `prettierRecommended` in your flat config:

```js
import js from "@eslint/js";
import prettierRecommended from "eslint-plugin-prettier/recommended";
import {
  sdgIgnores,
  sdgEslintConfig,
  sdgTestConfig,
} from "./.ai/kit/tooling/eslint-config/snippet.mjs";

export default [
  sdgIgnores,
  js.configs.recommended,
  prettierRecommended,
  sdgEslintConfig,
  sdgTestConfig,
];
```

`sdgIgnores` keeps every rule, those of ESLint and Prettier too, off the kit:
without it, `eslint . --fix` rewrites `.ai/kit/`, and `audit` names it as drift.
A config wired before it existed needs the import and the line added by hand.

3. Copy `.ai/kit/tooling/eslint-config/.prettierrc` to your project root (or merge with your existing config).

4. Wire auto-fix on save in VSCode (`.vscode/settings.json`):

```json
{
  "editor.formatOnSave": true,
  "editor.codeActionsOnSave": {
    "source.fixAll.eslint": true
  }
}
```

**Rules included:**

| Rule                                    | Coverage                                                                       |
| :-------------------------------------- | :----------------------------------------------------------------------------- |
| `curly: all`                            | Every `if`/`else`/`for`/`while` body must use `{ }`                            |
| `local/semantic-spacing`                | Blank line required after multiline statement in non-trivial functions         |
| `local/no-boolean-comparison`           | `value === true/false` → `value` / `!value`, offered, never applied by `--fix` |
| `local/no-inline-assert`                | Named `actual*` / `expected*` identifiers on both sides of every assertion     |
| `local/blank-before-assertion`          | Blank line before the first assertion in a block (test files only)             |
| `local/duplicate-consecutive-statement` | Two adjacent statements with identical source text                             |
| `local/explaining-return`               | Logic in a `return`, and a `const` that only renames what it returns (warning) |
| `local/stepdown`                        | A top-level function with one caller, declared above that caller (warning)     |
| `no-nested-ternary`                     | A ternary inside a ternary                                                     |
| `multiline-ternary`                     | A ternary that spans lines puts each branch on its own line                    |
| `operator-linebreak`                    | Operators end the line, except `?` and `:`, which start it                     |
| `padding-line-between-statements`       | Blank line required before/after function declarations                         |
| `prettier`                              | Formatting, through `eslint-plugin-prettier` and the `.prettierrc`             |

Or ask your agent: "wire the SDG ESLint rules into my eslint.config.mjs."
