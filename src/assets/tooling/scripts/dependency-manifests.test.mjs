import { describe, it } from "node:test";
import assert from "node:assert/strict";
import path from "node:path";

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
      ["mypy", "mypy", 16],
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

describe("dependency-manifests, Cargo.toml", () => {
  const cargoText = [
    "[package]",
    'name = "demo"',
    "[dependencies]",
    'serde = { version = "1", features = ["derive"] }',
    'json = { package = "serde_json", version = "1" }',
    'local = { path = "../local" }',
    'remote = { git = "https://example.com/remote" }',
    'internal = { version = "1", registry = "company" }',
    "shared.workspace = true",
    'mirrored = { version = "1", registry-index = "sparse+https://x" }',
    "[dev-dependencies]",
    'proptest = "1"',
    "[build_dependencies]",
    'cc = "1"',
    "[build-dependencies]",
    'bindgen = "0.70"',
    "[target.'cfg(unix)'.dependencies]",
    'libc = "0.2"',
    "[target.'cfg(unix)'.dependencies.nix]",
    'version = "0.29"',
    "[workspace.dependencies]",
    'anyhow = "1"',
    "[dependencies.bare]",
    "[patch.crates-io]",
    'patched = { path = "../patched" }',
  ].join("\n");

  it("reads every dependency table, each with its line, and the real name of a renamed crate", () => {
    const reading = DependencyManifests.readCargoManifest(cargoText);
    const expectedEntries = [
      ["serde", "1", "serde", 4, null],
      ["json", "1", "serde_json", 5, null],
      ["local", "", null, 6, "a path dependency"],
      ["remote", "", null, 7, "a git dependency"],
      ["internal", "", null, 8, "a dependency on the registry company"],
      ["shared", "", null, 9, "a dependency the workspace declares"],
      [
        "mirrored",
        "",
        null,
        10,
        "a dependency on the registry sparse+https://x",
      ],
      ["proptest", "1", "proptest", 12, null],
      ["cc", "1", "cc", 14, null],
      ["bindgen", "0.70", "bindgen", 16, null],
      ["libc", "0.2", "libc", 18, null],
      ["nix", "0.29", "nix", 19, null],
      ["anyhow", "1", "anyhow", 22, null],
      ["bare", "*", "bare", 23, null],
    ];

    const actualEntries = reading.entries.map(
      ({ name, spec, target, line, skipReason }) => [
        name,
        spec,
        target,
        line,
        skipReason,
      ],
    );

    assert.deepEqual(actualEntries, expectedEntries);
  });

  it("finds Cargo.toml at any depth, and refuses one that does not parse", () => {
    const inputPaths = ["Cargo.toml", "crates/core/Cargo.toml", "cargo.toml"];
    const expectedResult = [["crates", "crates", null], null];
    const actualResult = [
      inputPaths.map(
        (filePath) =>
          DependencyManifests.findManifestKind(filePath)?.ecosystem ?? null,
      ),
      DependencyManifests.readCargoManifest("[dependencies\n"),
    ];

    assert.deepEqual(actualResult, expectedResult);
  });
});

describe("dependency-manifests, a Cargo source that replaces crates.io", () => {
  const manifestText = '[dependencies]\nacme-core = "1"\n';

  function makeContext({ siblings = {}, localFiles = {}, environment = {} }) {
    const context = {
      manifestPath: "crates/demo/Cargo.toml",
      readSibling: (filePath) => siblings[filePath] ?? null,
      listFiles: () => [],
      environment,
      rootDirectory: path.join(path.sep, "work", "repo"),
      readLocalFile: (filePath) => localFiles[filePath] ?? null,
    };

    return context;
  }

  const replacing = '[source.crates-io]\nreplace-with = "company"\n';

  it("routes the manifest when a config in or above the repository, or in CARGO_HOME, replaces crates.io", () => {
    const inputContexts = [
      makeContext({ siblings: { ".cargo/config.toml": replacing } }),
      makeContext({ siblings: { "crates/.cargo/config": replacing } }),
      makeContext({
        localFiles: {
          [path.join(path.sep, "work", ".cargo", "config.toml")]: replacing,
        },
      }),
      makeContext({
        environment: { CARGO_HOME: path.join(path.sep, "cargo") },
        localFiles: {
          [path.join(path.sep, "cargo", "config.toml")]: replacing,
        },
      }),
      makeContext({ siblings: { ".cargo/config.toml": "[source\n" } }),
      makeContext({
        siblings: { ".cargo/config.toml": "[build]\njobs = 2\n" },
      }),
    ];

    const expectedSources = [
      ".cargo/config.toml replaces crates.io with the source company",
      "crates/.cargo/config replaces crates.io with the source company",
      "a Cargo config outside the repository replaces crates.io with the source company",
      "a Cargo config outside the repository replaces crates.io with the source company",
      ".cargo/config.toml does not parse, so where Cargo fetches from is unknown",
      null,
    ];

    const actualSources = inputContexts.map(
      (context) =>
        DependencyManifests.readCargoManifest(manifestText, context)
          .privateSource,
    );

    assert.deepEqual(actualSources, expectedSources);
  });

  it("reads a package or registry that is not a string as no name", () => {
    const reading = DependencyManifests.readCargoManifest(
      '[dependencies]\nodd = { package = ["x"] }\nother = { registry = ["y"] }\n',
    );

    const expectedEntries = [
      ["odd", ""],
      ["other", "a dependency on the registry named"],
    ];

    const actualEntries = reading.entries.map(
      ({ name, target, skipReason }) => [name, target ?? skipReason],
    );

    assert.deepEqual(actualEntries, expectedEntries);
  });
});

describe("dependency-manifests, go.mod", () => {
  const goModText = [
    "module example.com/demo",
    "",
    "go 1.22",
    "",
    "require (",
    "\tgithub.com/BurntSushi/toml v1.3.2 // indirect",
    '\t"golang.org/x/text" v0.14.0',
    "\tcorp.example/lib v1.0.0",
    "\tgithub.com/acme/private/tool v0.1.0",
    "\tgithub.com/acme/public v0.2.0",
    "\t// example.com/commented-in-block v1.0.0",
    ")",
    "// require example.com/commented v1.0.0",
    "",
    "require example.com/old v1.0.0 // a single line",
    "require example.com/pinned v1.0.0",
    "require example.com/parent v1.0.0",
    "require example.com/forked v1.0.0",
    "",
    "replace example.com/old => ./old",
    "replace golang.org/x/text v0.14.0 => github.com/fork/text v0.14.1",
    "replace example.com/pinned v9.9.9 => ../pinned",
    "replace example.com/parent => ..",
    "replace example.com/forked => ./forked",
    "replace example.com/forked v1.0.0 => github.com/fork/forked v1.0.1",
    "exclude example.com/excluded v1.0.0",
  ].join("\n");

  function makeContext(environment, localFiles = {}, platform = "linux") {
    const context = {
      manifestPath: "go.mod",
      readSibling: () => null,
      listFiles: () => [],
      environment,
      rootDirectory: "",
      readLocalFile: (filePath) => localFiles[filePath] ?? null,
      platform,
    };

    return context;
  }

  it("reads every require, single and in a block, and asks a replaced module by its replacement", () => {
    const reading = DependencyManifests.readGoManifest(
      goModText,
      makeContext({
        GOPRIVATE: "*.example",
        GONOPROXY: "github.com/*/private",
      }),
    );

    const expectedEntries = [
      ["github.com/BurntSushi/toml", "v1.3.2", "github.com/BurntSushi/toml", 6],
      ["golang.org/x/text", "v0.14.0", "github.com/fork/text", 7],
      [
        "corp.example/lib",
        "v1.0.0",
        "a private module (GOPRIVATE or GONOPROXY)",
        8,
      ],
      [
        "github.com/acme/private/tool",
        "v0.1.0",
        "a private module (GOPRIVATE or GONOPROXY)",
        9,
      ],
      ["github.com/acme/public", "v0.2.0", "github.com/acme/public", 10],
      ["example.com/old", "v1.0.0", "a module replaced by a folder", 15],
      ["example.com/pinned", "v1.0.0", "example.com/pinned", 16],
      ["example.com/parent", "v1.0.0", "a module replaced by a folder", 17],
      ["example.com/forked", "v1.0.0", "github.com/fork/forked", 18],
    ];

    const actualEntries = reading.entries.map(
      ({ name, spec, target, skipReason, line }) => [
        name,
        spec,
        target ?? skipReason,
        line,
      ],
    );

    assert.deepEqual(actualEntries, expectedEntries);
  });

  it("matches each pattern against a prefix with as many elements, with * inside one element", () => {
    const inputPatterns = [
      "github.com/acme",
      "github.com/acme/",
      "github.com/*",
      "*",
      "github.com/acme/tool/extra",
      "github.com/ac*",
      " , github.com/acme",
      "[",
    ];

    // why: a lone `*` matches the first element, so every module, as in Go.
    const expectedMatches = [true, true, true, true, false, true, true, false];
    const actualMatches = inputPatterns.map(
      (pattern) =>
        DependencyManifests.readGoManifest(
          "require github.com/acme/tool v1.0.0\n",
          makeContext({ GOPRIVATE: pattern }),
        ).entries[0].target === null,
    );

    assert.deepEqual(actualMatches, expectedMatches);
  });

  it("routes the manifest when GOPROXY names another proxy first, never printing it", () => {
    const inputProxies = [
      "https://user:secret@goproxy.corp.example,https://proxy.golang.org",
      "direct",
      "off",
      "https://proxy.golang.org,direct",
      "https://proxy.golang.org|https://goproxy.corp.example",
      "",
    ];

    const routed = "GOPROXY names a source other than proxy.golang.org first";
    const expectedSources = [routed, routed, routed, null, null, null];
    const actualSources = inputProxies.map(
      (goProxy) =>
        DependencyManifests.readGoManifest(
          "module x\n",
          makeContext({ GOPROXY: goProxy }),
        ).privateSource,
    );

    assert.deepEqual(actualSources, expectedSources);
  });

  it("reads the settings go env -w keeps in its file, the environment first", () => {
    const linuxFile = path.join("/home/dev", ".config", "go", "env");
    const windowsFile = path.join("C:/Users/dev/AppData", "go", "env");
    const customFile = path.join("/custom", "goenv");
    const privateFile = "GOPRIVATE=github.com/acme\n";
    const required = "require github.com/acme/tool v1.0.0\n";

    const inputContexts = [
      makeContext({ HOME: "/home/dev" }, { [linuxFile]: privateFile }),
      makeContext(
        { APPDATA: "C:/Users/dev/AppData" },
        { [windowsFile]: privateFile },
        "win32",
      ),
      makeContext({ GOENV: customFile }, { [customFile]: privateFile }),
      makeContext(
        { HOME: "/home/dev", GOENV: "off" },
        { [linuxFile]: privateFile, off: privateFile },
      ),
      makeContext(
        { HOME: "/home/dev", GOPRIVATE: "other.example" },
        { [linuxFile]: privateFile },
      ),
      makeContext(
        { HOME: "/home/dev" },
        { [linuxFile]: "GOPROXY=https://goproxy.corp.example\n" },
      ),
    ];

    const expectedResult = [
      [true, null],
      [true, null],
      [true, null],
      [false, null],
      [false, null],
      [false, "GOPROXY names a source other than proxy.golang.org first"],
    ];

    const actualResult = inputContexts.map((context) => {
      const reading = DependencyManifests.readGoManifest(required, context);
      return [reading.entries[0].target === null, reading.privateSource];
    });

    assert.deepEqual(actualResult, expectedResult);
  });

  it("finds go.mod at any depth, and refuses one whose block never closes", () => {
    const inputPaths = ["go.mod", "tools/go.mod", "go.sum", "go.mod.bak"];
    const expectedResult = [["go", "go", null, null], null];
    const actualResult = [
      inputPaths.map(
        (filePath) =>
          DependencyManifests.findManifestKind(filePath)?.ecosystem ?? null,
      ),
      DependencyManifests.readGoManifest("require (\n\tx.example/a v1\n"),
    ];

    assert.deepEqual(actualResult, expectedResult);
  });
});

describe("dependency-manifests, pom.xml", () => {
  const pomText = [
    '<?xml version="1.0"?>',
    "<project>",
    "  <parent>",
    "    <groupId>org.parent</groupId>",
    "    <artifactId>parent</artifactId>",
    "    <version>3</version>",
    "  </parent>",
    "  <artifactId>demo</artifactId>",
    "  <profiles><profile><properties><guava.group>wrong</guava.group></properties></profile></profiles>",
    "  <properties>",
    "    <guava.group>com.google.guava</guava.group>",
    "    <alias.group>${guava.group}</alias.group>",
    "    <loop.group>${loop.group}</loop.group>",
    "  </properties>",
    "  <dependencies>",
    "    <dependency>",
    "      <exclusions>",
    "        <exclusion><groupId>x.y</groupId><artifactId>z</artifactId></exclusion>",
    "      </exclusions>",
    "      <groupId>${alias.group}</groupId>",
    "      <artifactId>guava</artifactId>",
    "    </dependency>",
    "    <!-- <dependency><groupId>a.b</groupId>",
    "      <artifactId>commented</artifactId></dependency> -->",
    "    <dependency>",
    "      <groupId>${loop.group}</groupId>",
    "      <artifactId>loop</artifactId>",
    "    </dependency>",
    "    <dependency>",
    "      <groupId>${undefined.group}</groupId>",
    "      <artifactId>lost</artifactId>",
    "    </dependency>",
    "    <dependency>",
    "      <groupId>com.sun</groupId>",
    "      <artifactId>tools</artifactId>",
    "      <scope>system</scope>",
    "    </dependency>",
    "    <dependency>",
    "      <groupId>${project.groupId}</groupId>",
    "      <artifactId>sibling</artifactId>",
    "    </dependency>",
    "    <dependency>",
    "      <groupId>${project.groupId}</groupId>",
    "      <artifactId>published</artifactId>",
    "    </dependency>",
    "    <dependency>",
    "      <groupId>org.parent.billing</groupId>",
    "      <artifactId>core</artifactId>",
    "    </dependency>",
    '    <dependency xmlns="http://maven.apache.org/POM/4.0.0" >',
    "      <groupId ><![CDATA[com.cdata]]></groupId>",
    "      <artifactId>spaced</artifactId>",
    "    </dependency >",
    "  </dependencies>",
    "</project>",
  ].join("\n");

  function makeContext({ siblings = {}, localFiles = {}, environment = {} }) {
    const context = {
      manifestPath: "app/pom.xml",
      readSibling: (filePath) => siblings[filePath] ?? null,
      listFiles: () => Object.keys(siblings),
      environment,
      rootDirectory: "",
      readLocalFile: (filePath) => localFiles[filePath] ?? null,
      platform: "linux",
    };

    return context;
  }

  const siblingPom =
    "<project><parent><groupId>x.parent</groupId><artifactId>p</artifactId></parent><groupId>org.parent</groupId><artifactId>sibling</artifactId></project>";

  it("reads each dependency as group:artifact, resolving properties, and names what it skips", () => {
    const reading = DependencyManifests.readPomManifest(
      pomText,
      makeContext({ siblings: { "lib/pom.xml": siblingPom } }),
    );

    const expectedEntries = [
      ["com.google.guava:guava", "com.google.guava:guava", 16],
      [
        "${loop.group}:loop",
        "a property this file does not define, not verified",
        25,
      ],
      [
        "${undefined.group}:lost",
        "a property this file does not define, not verified",
        29,
      ],
      ["com.sun:tools", "a system dependency", 33],
      ["org.parent:sibling", "a module of this repository", 38],
      [
        "org.parent:published",
        "a dependency in this project's own group, not verified",
        42,
      ],
      [
        "org.parent.billing:core",
        "a dependency in this project's own group, not verified",
        46,
      ],
      ["com.cdata:spaced", "com.cdata:spaced", 50],
    ];

    const actualEntries = reading.entries.map(
      ({ name, target, skipReason, line }) => [
        name,
        target ?? skipReason,
        line,
      ],
    );

    assert.deepEqual(actualEntries, expectedEntries);
  });
});

describe("dependency-manifests, *.csproj", () => {
  const projectText = [
    '<Project Sdk="Microsoft.NET.Sdk">',
    "  <ItemGroup>",
    '    <PackageReference Include="Newtonsoft.Json" Version="13.0.3" />',
    '    <PackageReference Include="NoVersion" />',
    "    <PackageReference Include='Serilog'>",
    "      <Version>3.1.1</Version>",
    "    </PackageReference>",
    '    <PackageReference Include="$(SharedPackage)" Version="1.0.0" />',
    '    <PackageReference Update="Updated.Only" Version="2.0.0" />',
    '    <PackageReference Include="First;Second" />',
    "    <PackageReference Condition=\"'$(Major)' > '1'\" Include=\"Conditional\" />",
    '    <!-- <PackageReference Include="Commented" /> -->',
    "  </ItemGroup>",
    "</Project>",
  ].join("\n");

  function makeContext({
    siblings = {},
    localFiles = {},
    environment = {},
    platform = "linux",
  }) {
    const context = {
      manifestPath: "src/App/App.csproj",
      readSibling: (filePath) => siblings[filePath] ?? null,
      listFiles: () => Object.keys(siblings),
      environment,
      rootDirectory: path.join(path.sep, "work", "repo"),
      readLocalFile: (filePath) => localFiles[filePath] ?? null,
      platform,
    };

    return context;
  }

  it("reads each PackageReference Include, its version an attribute or a child", () => {
    const reading = DependencyManifests.readProjectManifest(
      projectText,
      makeContext({}),
    );

    const expectedEntries = [
      ["Newtonsoft.Json", "13.0.3", "Newtonsoft.Json", 3],
      ["NoVersion", "", "NoVersion", 4],
      ["Serilog", "3.1.1", "Serilog", 5],
      [
        "$(SharedPackage)",
        "",
        "an MSBuild property or wildcard, not verified",
        8,
      ],
      ["First", "", "First", 10],
      ["Second", "", "Second", 10],
      ["Conditional", "", "Conditional", 11],
    ];

    const actualEntries = reading.entries.map(
      ({ name, spec, target, skipReason, line }) => [
        name,
        spec,
        target ?? skipReason,
        line,
      ],
    );

    assert.deepEqual(actualEntries, expectedEntries);
  });

  const privateConfig =
    '<configuration><packageSources><add key="corp" value="https://nuget.corp.example/v3/index.json" /></packageSources></configuration>';

  const publicConfig =
    '<configuration><packageSources><clear /><add key="nuget.org" value="https://api.nuget.org/v3/index.json" /></packageSources></configuration>';

  it("routes the project when a nuget.config in or above it, or the user's own, names another source", () => {
    const inputContexts = [
      makeContext({ siblings: { "NuGet.Config": privateConfig } }),
      makeContext({ siblings: { "src/nuget.config": privateConfig } }),
      makeContext({ siblings: { "other/nuget.config": privateConfig } }),
      makeContext({ siblings: { "nuget.config": publicConfig } }),
      makeContext({
        localFiles: {
          [path.join(path.sep, "work", "NuGet.Config")]: privateConfig,
        },
      }),
      makeContext({
        environment: { HOME: path.join(path.sep, "home", "dev") },
        localFiles: {
          [path.join(
            path.sep,
            "home",
            "dev",
            ".nuget",
            "NuGet",
            "NuGet.Config",
          )]: privateConfig,
        },
      }),
      makeContext({
        platform: "win32",
        environment: { APPDATA: path.join(path.sep, "appdata") },
        localFiles: {
          [path.join(path.sep, "appdata", "NuGet", "NuGet.Config")]:
            privateConfig,
        },
      }),
    ];

    inputContexts.push(
      makeContext({
        localFiles: {
          [path.join(path.sep, "work", "repo", "src", "App", "nuget.config")]:
            privateConfig,
        },
      }),
    );

    const outside =
      "a NuGet config outside the repository names a package source other than nuget.org";

    const expectedSources = [
      "NuGet.Config names a package source other than nuget.org",
      "src/nuget.config names a package source other than nuget.org",
      null,
      null,
      outside,
      outside,
      outside,
      "src/App/nuget.config names a package source other than nuget.org",
    ];

    const actualSources = inputContexts.map(
      (context) =>
        DependencyManifests.readProjectManifest(projectText, context)
          .privateSource,
    );

    assert.deepEqual(actualSources, expectedSources);
  });
});

describe("dependency-manifests, a pom.xml routed elsewhere", () => {
  const dependencyPom =
    "<project><groupId>a.b</groupId><artifactId>c</artifactId><dependencies><dependency><groupId>d.e</groupId><artifactId>f</artifactId></dependency></dependencies></project>";

  function readSource({
    pomText = dependencyPom,
    localFiles = {},
    environment = {},
  }) {
    const context = {
      manifestPath: "pom.xml",
      readSibling: () => null,
      listFiles: () => [],
      environment,
      rootDirectory: "",
      readLocalFile: (filePath) => localFiles[filePath] ?? null,
      platform: "linux",
    };

    const source = DependencyManifests.readPomManifest(
      pomText,
      context,
    ).privateSource;

    return source;
  }

  it("routes a pom with its own repositories, or a settings file that mirrors Central or adds one", () => {
    const home = path.join(path.sep, "home", "dev");
    const mavenHome = path.join(path.sep, "opt", "maven");
    const userSettings = path.join(home, ".m2", "settings.xml");
    const settingsFor = (body) => `<settings>${body}</settings>`;

    const actualSources = [
      readSource({
        pomText: dependencyPom.replace(
          "</project>",
          "\n<repositories><repository><id>corp</id></repository></repositories></project>",
        ),
      }),
      readSource({
        environment: { HOME: home },
        localFiles: {
          [userSettings]: settingsFor(
            "<mirrors><mirror><mirrorOf>*</mirrorOf></mirror></mirrors>",
          ),
        },
      }),
      readSource({
        environment: { MAVEN_HOME: mavenHome },
        localFiles: {
          [path.join(mavenHome, "conf", "settings.xml")]: settingsFor(
            "<mirrors><mirror><mirrorOf>external:*,!corp</mirrorOf></mirror></mirrors>",
          ),
        },
      }),
      readSource({
        environment: { HOME: home },
        localFiles: {
          [userSettings]: settingsFor(
            "<profiles><profile><repositories><repository /></repositories></profile></profiles>",
          ),
        },
      }),
      readSource({
        environment: { HOME: home },
        localFiles: {
          [userSettings]: settingsFor(
            "<mirrors><mirror><mirrorOf>corp-only</mirrorOf></mirror></mirrors><!-- <repository> -->",
          ),
        },
      }),
      DependencyManifests.readPomManifest("<html></html>"),
      DependencyManifests.readProjectManifest("<html></html>"),
      readSource({
        pomText: dependencyPom.replace(
          "</project>",
          "<pluginRepositories><pluginRepository /></pluginRepositories></project>",
        ),
      }),
      readSource({
        environment: { HOME: home },
        localFiles: {
          [userSettings]: settingsFor(
            "<pluginRepositories><pluginRepository><id>corp</id></pluginRepository></pluginRepositories>",
          ),
        },
      }),
    ];

    const settings =
      "a Maven settings file outside the repository mirrors Maven Central or adds a repository";

    const expectedSources = [
      "it declares its own repositories (line 2)",
      settings,
      settings,
      settings,
      null,
      null,
      null,
      "it declares its own repositories (line 1)",
      settings,
    ];

    assert.deepEqual(actualSources, expectedSources);
  });
});

describe("dependency-manifests, sources named in the project or the working tree", () => {
  it("routes a csproj that names a source in RestoreSources, and a Cargo.toml under an ignored config", () => {
    const rootDirectory = path.join(path.sep, "work", "repo");
    const context = {
      manifestPath: "crates/demo/Cargo.toml",
      readSibling: () => null,
      listFiles: () => [],
      environment: {},
      rootDirectory,
      readLocalFile: (filePath) =>
        filePath === path.join(rootDirectory, "crates", ".cargo", "config.toml")
          ? '[source.crates-io]\nreplace-with = "company"\n'
          : null,
      platform: "linux",
    };

    const projectWith = (body) =>
      `<Project>\n<PropertyGroup>${body}</PropertyGroup>\n<ItemGroup><PackageReference Include="A" /></ItemGroup></Project>`;

    const expectedSources = [
      "it names a package source in RestoreSources (line 2)",
      "it names a package source in RestoreAdditionalProjectSources (line 2)",
      null,
      "crates/.cargo/config.toml replaces crates.io with the source company",
    ];

    const actualSources = [
      DependencyManifests.readProjectManifest(
        projectWith(
          "<RestoreSources>https://api.nuget.org/v3/index.json;https://nuget.corp.example/v3/index.json</RestoreSources>",
        ),
      ).privateSource,
      DependencyManifests.readProjectManifest(
        projectWith(
          "<RestoreAdditionalProjectSources>$(Feed)</RestoreAdditionalProjectSources>",
        ),
      ).privateSource,
      DependencyManifests.readProjectManifest(
        projectWith(
          "<RestoreSources> https://api.nuget.org/v3/index.json; </RestoreSources>",
        ),
      ).privateSource,
      DependencyManifests.readCargoManifest(
        '[dependencies]\nx = "1"\n',
        context,
      ).privateSource,
    ];

    assert.deepEqual(actualSources, expectedSources);
  });
});
