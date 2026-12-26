import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { ESLint } from 'eslint';
import * as snippet from './snippet.mjs';

const { sdgIgnores, sdgEslintConfig, sdgTestConfig } = snippet;

const TEST_RULE = 'local/blank-before-assertion';

function makeLinter(configs) {
  const linter = new ESLint({
    overrideConfigFile: true,
    overrideConfig: [{ files: ['**/*.json', '**/*.ts'] }, ...configs],
  });

  return linter;
}

describe('the ESLint config the kit ships', () => {
  it('leaves the kit alone, at the root and in a package', async () => {
    const linter = makeLinter([sdgIgnores, sdgEslintConfig, sdgTestConfig]);
    const inputPaths = [
      '.ai/kit/tooling/scripts/bump.mjs',
      'packages/api/.ai/kit/tooling/scripts/bump.mjs',
      'src/a.mjs',
    ];

    const expectedIgnored = [true, true, false];
    const actualIgnored = await Promise.all(
      inputPaths.map((filePath) => linter.isPathIgnored(filePath))
    );

    assert.deepEqual(actualIgnored, expectedIgnored);
  });

  it('keeps its own rules off the kit where a project lacks the ignores', async () => {
    const linter = makeLinter([sdgEslintConfig, sdgTestConfig]);
    const inputPaths = ['.ai/kit/tooling/scripts/bump.mjs', 'src/a.mjs'];

    const expectedHasRule = [false, true];
    const actualHasRule = await Promise.all(
      inputPaths.map(async (filePath) => {
        const config = await linter.calculateConfigForFile(filePath);
        const hasRule = Boolean(config?.rules?.['local/semantic-spacing']);
        return hasRule;
      })
    );

    assert.deepEqual(actualHasRule, expectedHasRule);
  });

  it('reads a test file as code only', async () => {
    const linter = makeLinter([sdgEslintConfig, sdgTestConfig]);
    const inputPaths = ['src/a.test.mjs', 'src/a.spec.ts', 'src/a.test.json', 'src/a.mjs'];

    const expectedHasRule = [true, true, false, false];
    const actualHasRule = await Promise.all(
      inputPaths.map(async (filePath) => {
        const config = await linter.calculateConfigForFile(filePath);
        const hasRule = Boolean(config?.rules?.[TEST_RULE]);
        return hasRule;
      })
    );

    assert.deepEqual(actualHasRule, expectedHasRule);
  });
});
