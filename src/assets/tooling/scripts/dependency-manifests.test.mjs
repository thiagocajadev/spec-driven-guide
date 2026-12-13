import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { DependencyManifests } from "./dependency-manifests.mjs";

describe("dependency-manifests, the manifest kinds", () => {
  it("finds package.json at any depth and nothing else", () => {
    const inputPaths = [
      "package.json",
      "packages/app/package.json",
      String.raw`packages\app\package.json`,
      "package.json.bak",
      "README.md",
    ];

    const expectedEcosystems = ["npm", "npm", "npm", null, null];
    const actualEcosystems = inputPaths.map(
      (filePath) =>
        DependencyManifests.findManifestKind(filePath)?.ecosystem ?? null,
    );

    assert.deepEqual(actualEcosystems, expectedEcosystems);
  });

  it("reads a package.json and refuses one that is not an object", () => {
    const reading = DependencyManifests.readPackageManifest(
      JSON.stringify({
        dependencies: { "left-pad": "^1.3.0", local: "file:../local" },
      }),
    );

    const expectedResult = [
      [
        ["left-pad", "left-pad", null],
        ["local", null, "file:../local is not a registry version"],
      ],
      null,
      null,
    ];

    const actualResult = [
      reading.entries.map(({ name, target, skipReason }) => [
        name,
        target,
        skipReason,
      ]),
      DependencyManifests.readPackageManifest("[]"),
      DependencyManifests.readPackageManifest('{ "name": '),
    ];

    assert.deepEqual(actualResult, expectedResult);
  });
});

describe("dependency-manifests, the Python manifest kinds", () => {
  it("finds requirements*.txt and pyproject.toml at any depth", () => {
    const inputPaths = [
      "requirements.txt",
      "app/requirements-dev.txt",
      "pyproject.toml",
      "requirements/base.txt",
      "dev-requirements.txt",
      "requirements/nested/base.txt",
    ];

    const expectedEcosystems = ["pypi", "pypi", "pypi", "pypi", null, null];
    const actualEcosystems = inputPaths.map(
      (filePath) =>
        DependencyManifests.findManifestKind(filePath)?.ecosystem ?? null,
    );

    assert.deepEqual(actualEcosystems, expectedEcosystems);
  });
});

describe("dependency-manifests, what a change adds", () => {
  it("counts a new name and a kept name with a new target", () => {
    const before = [
      { name: "kept", spec: "^1.0.0", target: "kept" },
      { name: "moved", spec: "^1.0.0", target: "moved" },
    ];

    const after = [
      { name: "kept", spec: "^1.0.0", target: "kept" },
      { name: "moved", spec: "npm:other@1", target: "other" },
      { name: "fresh", spec: "^1.0.0", target: "fresh" },
    ];

    const expectedNames = ["moved", "fresh"];
    const actualNames = DependencyManifests.listAddedEntries(before, after).map(
      ({ name }) => name,
    );

    assert.deepEqual(actualNames, expectedNames);
  });
});

describe("dependency-manifests, requirements.txt", () => {
  const includedFiles = {
    "requirements/dev.txt": "pytest>=7  # tests\n-r ../requirements.txt\n",
    "requirements/private.txt": "--extra-index-url https://pypi.example\n",
    "requirements/loop-a.txt": "-r loop-b.txt\nlooped\n",
    "requirements/loop-b.txt": "-r loop-a.txt\n",
  };

  const context = {
    manifestPath: "requirements.txt",
    readSibling: (filePath) => includedFiles[filePath] ?? null,
    listFiles: () => Object.keys(includedFiles),
    environment: {},
  };

  it("reads names, versions and markers, and normalizes each name", () => {
    const reading = DependencyManifests.readRequirementsManifest(
      [
        "# pinned",
        'Django==4.2 ; python_version >= "3.8"',
        "requests[socks] >= 2.0 \\",
        "    --hash=sha256:abc",
        "My_Pkg.Name",
        "-c constraints.txt",
        "not a requirement!",
      ].join("\n"),
      context,
    );

    const expectedEntries = [
      ["Django", "django", 2],
      ["requests", "requests", 3],
      ["My_Pkg.Name", "my-pkg-name", 5],
      ["not a requirement!", "not a requirement!", 7],
    ];

    const actualEntries = reading.entries.map(({ name, target, line }) => [
      name,
      target,
      line,
    ]);

    assert.deepEqual(actualEntries, expectedEntries);
  });

  it("leaves a URL, a VCS remote, a path and an editable install alone", () => {
    const reading = DependencyManifests.readRequirementsManifest(
      [
        "pkg @ https://example.com/pkg.zip",
        "git+https://github.com/owner/repo.git#egg=repo",
        "./wheels/pkg.whl",
        "-e ./local",
      ].join("\n"),
      context,
    );

    const expectedEntries = [
      [null, "a URL requirement"],
      [null, "a URL or VCS requirement"],
      [null, "a path requirement"],
      [null, "an editable requirement"],
    ];

    const actualEntries = reading.entries.map(({ target, skipReason }) => [
      target,
      skipReason,
    ]);

    assert.deepEqual(actualEntries, expectedEntries);
  });

  it("follows an include inside the repository, once, and names the rest", () => {
    const reading = DependencyManifests.readRequirementsManifest(
      [
        "-r requirements/dev.txt",
        "-r ../outside.txt",
        "--requirement=absent.txt",
        "-r requirements/loop-a.txt",
      ].join("\n"),
      context,
    );

    const expectedEntries = [
      ["pytest", "pytest", "requirements/dev.txt", 1, null],
      ["-r ../outside.txt", null, null, 2, "an include outside the repository"],
      ["-r absent.txt", null, null, 3, "an include that is not there"],
      ["looped", "looped", "requirements/loop-a.txt", 2, null],
    ];

    const actualEntries = reading.entries.map(
      ({ name, target, origin, line, skipReason }) => [
        name,
        target,
        origin,
        line,
        skipReason,
      ],
    );

    assert.deepEqual(actualEntries, expectedEntries);
  });

  it("routes the whole file to a private source on an index option, included too", () => {
    const inputTexts = [
      "--extra-index-url https://pypi.example\nfoo\n",
      "-ihttps://pypi.example\n",
      "--no-index\n",
      "--find-links ./wheels\nfoo\n",
      "-r requirements/private.txt\nfoo\n",
      "foo\n--index-urlish\n",
    ];

    const expectedSources = [
      "it names a package source (--extra-index-url at requirements.txt:1)",
      "it names a package source (-i at requirements.txt:1)",
      "it names a package source (--no-index at requirements.txt:1)",
      "it names a package source (--find-links at requirements.txt:1)",
      "it names a package source (--extra-index-url at requirements/private.txt:1)",
      null,
    ];

    const actualSources = inputTexts.map(
      (text) =>
        DependencyManifests.readRequirementsManifest(text, context)
          .privateSource,
    );

    assert.deepEqual(actualSources, expectedSources);
  });
});

describe("dependency-manifests, pyproject.toml", () => {
  const pyprojectText = [
    "[project]",
    'name = "demo"',
    "dependencies = [",
    '  "attrs>=22",  # pinned',
    '  "pkg @ https://example.com/pkg.zip",',
    "]",
    "[project.optional-dependencies]",
    'dev = ["Black"]',
    "[dependency-groups]",
    'test = ["pytest", { include-group = "dev" }]',
    "[tool.poetry.dependencies]",
    'python = "^3.10"',
    'Flask = "^2"',
    'local = { path = "../local" }',
    'multi = [{ version = "1" }, { git = "https://x" }]',
    "[tool.poetry.group.dev.dependencies.mypy]",
    'version = "^1"',
  ].join("\n");

  it("reads PEP 621, PEP 735 and Poetry tables, each with its line", () => {
    const reading = DependencyManifests.readPyprojectManifest(pyprojectText);
    const expectedEntries = [
      ["attrs", "attrs", 4],
      ["pkg", null, 5],
      ["Black", "black", 8],
      ["pytest", "pytest", 10],
      ["Flask", "flask", 13],
      ["local", null, 14],
      ["multi", "multi", 15],
      ["mypy", "mypy", 17],
    ];

    const actualEntries = reading.entries.map(({ name, target, line }) => [
      name,
      target,
      line,
    ]);

    assert.deepEqual(actualEntries, expectedEntries);
  });

  it("routes a file that declares its own index, and refuses one that does not parse", () => {
    const inputTexts = [
      '[[tool.poetry.source]]\nname = "private"\n',
      '[tool.uv]\nindex-url = "https://pypi.example"\n',
      '[[tool.uv.index]]\nurl = "https://pypi.example"\n',
      "[tool.uv.sources]\nfoo = { workspace = true }\n",
    ];

    const expectedResult = [
      "it declares its own package index (tool.poetry.source, line 1)",
      "it declares its own package index (tool.uv.index-url, line 2)",
      "it declares its own package index (tool.uv.index, line 1)",
      null,
      null,
      null,
    ];

    const actualResult = [
      ...inputTexts.map(
        (text) => DependencyManifests.readPyprojectManifest(text).privateSource,
      ),
      DependencyManifests.readPyprojectManifest("[project\n"),
      DependencyManifests.readPyprojectManifest('a = "x" b\n'),
    ];

    assert.deepEqual(actualResult, expectedResult);
  });
});

describe("dependency-manifests, a file routed by its parent", () => {
  it("routes a file a parent includes when the parent names a source", () => {
    const files = {
      "requirements.txt":
        "--extra-index-url https://pypi.example\n-r requirements-dev.txt\n",
      "requirements-dev.txt": "internal-lib\n",
      "requirements/other.txt": "requests\n",
    };

    const makeContext = (manifestPath) => ({
      manifestPath,
      readSibling: (filePath) => files[filePath] ?? null,
      listFiles: () => Object.keys(files),
      environment: {},
    });

    const expectedSources = [
      "it is included by requirements.txt, where it names a package source (--extra-index-url at requirements.txt:1)",
      null,
    ];

    const actualSources = [
      "requirements-dev.txt",
      "requirements/other.txt",
    ].map(
      (manifestPath) =>
        DependencyManifests.readRequirementsManifest(
          files[manifestPath],
          makeContext(manifestPath),
        ).privateSource,
    );

    assert.deepEqual(actualSources, expectedSources);
  });
});

describe("dependency-manifests, pyproject.toml written inline", () => {
  it("reads inline tables and a quoted group name with a dot", () => {
    const reading = DependencyManifests.readPyprojectManifest(
      [
        "[project]",
        'optional-dependencies = { dev = ["ghost-one"] }',
        "[dependency-groups]",
        '"docs.build" = ["ghost-two"]',
        "[tool.poetry]",
        'dependencies = { ghost-three = "1", local = { path = "x" } }',
        "[tool.uv]",
        'dev-dependencies = ["ghost-four"]',
      ].join("\n"),
    );

    const expectedEntries = [
      ["ghost-one", 2],
      ["ghost-two", 4],
      ["ghost-four", 8],
      ["ghost-three", 6],
      [null, 6],
    ];

    const actualEntries = reading.entries.map(({ target, line }) => [
      target,
      line,
    ]);

    assert.deepEqual(actualEntries, expectedEntries);
  });

  it("routes an index written as an inline table", () => {
    const expectedSource =
      "it declares its own package index (tool.uv.index-url, line 1)";

    const actualSource = DependencyManifests.readPyprojectManifest(
      'tool = { uv = { index-url = "https://pypi.example" } }\n',
    ).privateSource;

    assert.equal(actualSource, expectedSource);
  });
});

describe("dependency-manifests, the TOML reader", () => {
  it("reads strings, raw scalars, quoted keys and multi-line arrays", () => {
    const document = DependencyManifests.readToml(
      [
        "[a.'b.c']",
        'basic = "x\\"y\\u0041"',
        "literal = 'C:\\path'",
        'multi = """one "two" three"""',
        'ending = """ends in a quote""""',
        "literal_ending = '''ends in a quote''''",
        "date = 1979-05-27 07:32:00Z  # comment",
        '"quoted.key" = [',
        "  1,",
        "  2,  # trailing comma",
        "]",
      ].join("\n"),
    );

    const expectedStatements = [
      [["a", "b.c", "basic"], 'x"yA'],
      [["a", "b.c", "literal"], String.raw`C:\path`],
      [["a", "b.c", "multi"], 'one "two" three'],
      [["a", "b.c", "ending"], 'ends in a quote"'],
      [["a", "b.c", "literal_ending"], "ends in a quote'"],
      [["a", "b.c", "date"], "1979-05-27 07:32:00Z"],
      [
        ["a", "b.c", "quoted.key"],
        ["1", "2"],
      ],
    ];

    const actualStatements = document.statements.map(({ path, node }) => [
      path,
      node.kind === "array" ? node.items.map((item) => item.value) : node.value,
    ]);

    assert.deepEqual(actualStatements, expectedStatements);
  });
});
