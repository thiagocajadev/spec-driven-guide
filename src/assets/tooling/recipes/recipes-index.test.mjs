import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const RECIPES_FOLDER = path.dirname(fileURLToPath(import.meta.url));
const INDEX_FILE = path.join(RECIPES_FOLDER, "..", "README.md");
const RECIPE_LINK = /\]\(recipes\/([a-z0-9-]+\.md)(?:#[^)]*)?\)/g;

/**
 * why: an agent opens the index and then one recipe. A recipe the index does
 * not list is one no agent finds, and it breaks nothing else.
 */
describe("the index of the tooling recipes", () => {
  it("lists every recipe in the folder, and only those", () => {
    const expectedGaps = { unlisted: [], missing: [] };
    const actualGaps = findIndexGaps(readIndex(), listRecipes());

    assert.deepEqual(actualGaps, expectedGaps);
  });

  it("reports a recipe left out and a link to a recipe that is gone", () => {
    const recipeNames = [...listRecipes(), "new-recipe.md"];
    const indexText = `${readIndex()}\n[old](recipes/old-recipe.md)\n`;

    const expectedGaps = {
      unlisted: ["new-recipe.md"],
      missing: ["old-recipe.md"],
    };

    const actualGaps = findIndexGaps(indexText, recipeNames);

    assert.deepEqual(actualGaps, expectedGaps);
  });
});

function readIndex() {
  const indexText = fileSystem.readFileSync(INDEX_FILE, "utf8");
  return indexText;
}

function listRecipes() {
  const recipeNames = fileSystem
    .readdirSync(RECIPES_FOLDER)
    .filter((fileName) => fileName.endsWith(".md"));

  return recipeNames;
}

function findIndexGaps(indexText, recipeNames) {
  const listedNames = [...indexText.matchAll(RECIPE_LINK)].map(
    ([, fileName]) => fileName,
  );

  const unlisted = recipeNames.filter((name) => !listedNames.includes(name));
  const missing = listedNames.filter((name) => !recipeNames.includes(name));

  const gaps = { unlisted, missing };
  return gaps;
}
