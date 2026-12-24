/**
 * Manifest Entries: what the readers of more than one ecosystem share, the
 * empty context, an entry that is not checked and the source of one.
 */

const NO_CONTEXT = {
  manifestPath: "",
  readSibling: () => null,
  listFiles: () => [],
  environment: {},
  rootDirectory: "",
  readLocalFile: () => null,
  platform: "",
};

function makeSkippedEntry(name, skipReason) {
  const skippedEntry = { name, spec: "", target: null, skipReason };
  return skippedEntry;
}

// why: kept in `spec`, where a move to another address shows; never printed,
// since an address can carry a credential.
function describeSource(fields, sourceKeys) {
  const source = sourceKeys
    .filter((key) => key in fields)
    .map((key) => `${key} = ${fields[key].value}`)
    .join(", ");

  return source;
}

export const ManifestEntries = {
  NO_CONTEXT,
  makeSkippedEntry,
  describeSource,
};
