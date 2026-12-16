/**
 * The tests' one way to make a temporary folder. Each folder is removed when
 * the test file's process ends, whatever path its test took, so a run of the
 * suite leaves the system temp folder as it found it.
 */

import fileSystem from "node:fs";
import os from "node:os";
import path from "node:path";

const madeDirectories = [];

/**
 * why: `node --test` runs each test file in a process of its own, so the
 * process's exit is the moment every test of the file is done with its folders.
 */
function make(prefix) {
  const directory = fileSystem.mkdtempSync(path.join(os.tmpdir(), prefix));

  if (madeDirectories.length === 0) {
    process.once("exit", removeMadeDirectories);
  }

  madeDirectories.push(directory);

  return directory;
}

/**
 * why: on Windows a folder a child process still holds refuses removal
 * (EBUSY, EPERM); a throw here would fail a test file whose tests all passed,
 * so cleanup is best effort, one folder at a time.
 */
function removeMadeDirectories() {
  for (const directory of madeDirectories) {
    try {
      fileSystem.rmSync(directory, { recursive: true, force: true });
    } catch {
      continue;
    }
  }
}

export const TemporaryDirectory = {
  make,
};
