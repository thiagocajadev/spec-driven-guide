/**
 * Kit Sources: the folders of this package that every project's kit is copied from.
 */

import path from "node:path";

import { FsUtils } from "../core/fs-utils.mjs";

const { getDirname } = FsUtils;

const __dirname = getDirname(import.meta.url);

const SOURCE_INSTRUCTIONS = path.join(
  __dirname,
  "../../..",
  "assets",
  "instructions",
);

const SOURCE_TOOLING = path.join(__dirname, "../../..", "assets", "tooling");

export const KitSources = {
  SOURCE_INSTRUCTIONS,
  SOURCE_TOOLING,
};
