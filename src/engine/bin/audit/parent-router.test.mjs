import { describe, it } from "node:test";
import assert from "node:assert/strict";
import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";

import { GitFixture } from "../../../../tests/support/git-fixture.mjs";
import { ParentRouter } from "./parent-router.mjs";

const { findParentRouters, checkParentRouters } = ParentRouter;

function makeNestedProject() {
  const outerDirectory = fileSystem.mkdtempSync(
    path.join(os.tmpdir(), "sdg-parent-router-"),
  );

  const projectDirectory = path.join(outerDirectory, "workspace", "project");
  fileSystem.mkdirSync(projectDirectory, { recursive: true });
  fileSystem.writeFileSync(path.join(projectDirectory, "AGENTS.md"), "# own\n");

  return { outerDirectory, projectDirectory };
}

describe("ParentRouter", () => {
  it("finds an AGENTS.md above the project and warns, leaving the exit code alone", () => {
    const { outerDirectory, projectDirectory } = makeNestedProject();
    const parentRouter = path.join(outerDirectory, "workspace", "AGENTS.md");

    fileSystem.writeFileSync(parentRouter, "# stale\n");

    const verdict = checkParentRouters(projectDirectory);
    const expectedVerdict = {
      isFailure: false,
      isWarning: true,
      isNamed: true,
    };

    const actualVerdict = {
      isFailure: verdict.isFailure,
      isWarning: verdict.isWarning,
      isNamed: verdict.reason.includes(parentRouter),
    };

    fileSystem.rmSync(outerDirectory, { recursive: true, force: true });

    assert.deepEqual(actualVerdict, expectedVerdict);
  });

  it("ignores the project's own AGENTS.md", () => {
    const { outerDirectory, projectDirectory } = makeNestedProject();

    const expectedInsideOuter = [];
    const actualInsideOuter = findParentRouters(projectDirectory).filter(
      (routerPath) => routerPath.startsWith(outerDirectory),
    );

    fileSystem.rmSync(outerDirectory, { recursive: true, force: true });

    assert.deepEqual(actualInsideOuter, expectedInsideOuter);
  });

  it("ignores the main checkout of a linked worktree, and no other folder above", async () => {
    const templateDirectory = await GitFixture.makeTemplate({
      files: { "AGENTS.md": "# own\n", "packages/shop/AGENTS.md": "# own\n" },
    });

    const outerDirectory = GitFixture.copyTemplate(templateDirectory);
    const mainCheckout = path.join(outerDirectory, "main");
    const worktree = path.join(mainCheckout, ".claude", "worktrees", "run");
    const strayRouter = path.join(mainCheckout, ".claude", "AGENTS.md");
    fileSystem.cpSync(templateDirectory, mainCheckout, { recursive: true });
    await GitFixture.runFixtureGit(mainCheckout, [
      ...["worktree", "add", "--quiet", "-b", "run", worktree],
    ]);

    fileSystem.writeFileSync(strayRouter, "# stale\n");

    const listNearRouters = (projectDirectory) =>
      findParentRouters(projectDirectory).filter((routerPath) =>
        routerPath.startsWith(mainCheckout),
      );

    const expected = {
      worktree: [strayRouter],
      package: [path.join(mainCheckout, "AGENTS.md")],
    };

    const actual = {
      worktree: listNearRouters(worktree),
      package: listNearRouters(path.join(mainCheckout, "packages", "shop")),
    };

    assert.deepEqual(actual, expected);
  });
});
