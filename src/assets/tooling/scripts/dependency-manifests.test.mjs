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

  it("names a line it cannot read, with the line, and goes on", () => {
    const reading = DependencyManifests.readRequirementsManifest(
      ["_internal==1.0", "{{ package }}", "flask==3.0"].join("\n"),
      context,
    );

    const expectedEntries = [
      ["_internal==1.0", 1],
      ["{{ package }}", 2],
      ["flask", 3],
    ];

    const actualEntries = reading.entries.map(({ target, line }) => [
      target,
      line,
    ]);

    assert.deepEqual(actualEntries, expectedEntries);
  });

  it("leaves a URL, a VCS remote, a path and an editable install alone", () => {
    const reading = DependencyManifests.readRequirementsManifest(
      [
        "pkg @ https://specdrivenguide.org/pkg.zip",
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
    '  "pkg @ https://specdrivenguide.org/pkg.zip",',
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

describe("dependency-manifests, a Python source named out of the first option", () => {
  it("routes a requirements file whose index option follows another on its line", () => {
    const inputTexts = [
      "--trusted-host corp --index-url https://corp.example\nacme==1\n",
      "--pypi-url=https://corp.example\nacme==1\n",
      "--trusted-host corp\nacme==1\n",
    ];

    const expectedSources = [
      "it names a package source (--index-url at requirements.txt:1)",
      "it names a package source (--pypi-url at requirements.txt:1)",
      null,
    ];

    const actualSources = inputTexts.map(
      (text) =>
        DependencyManifests.readRequirementsManifest(text, {
          manifestPath: "requirements.txt",
          readSibling: () => null,
          listFiles: () => [],
          environment: {},
        }).privateSource,
    );

    assert.deepEqual(actualSources, expectedSources);
  });
});

describe("dependency-manifests, a Python name with a source of its own", () => {
  const listTargets = (reading) => {
    const targets = reading.entries.map(({ name, target, spec }) => [
      name,
      target,
      spec,
    ]);

    return targets;
  };

  const MEMBER_TEXT =
    '[project]\ndependencies = ["Acme_Core>=1", "acme-git", "httpx"]\n';

  const makeContext = (files) => ({
    manifestPath: "packages/app/pyproject.toml",
    readSibling: (filePath) => files[filePath] ?? null,
    listFiles: () => Object.keys(files),
    environment: {},
  });

  it("leaves a [tool.uv.sources] name alone, declared here or above", () => {
    const inputSources = [
      '[tool.uv.sources]\nacme-core = { workspace = true }\nacme-git = { git = "https://git.example/a" }\n',
      '[tool.uv.sources.acme-core]\npath = "../core"\n[tool.uv.sources]\nacme-git = [{ git = "https://git.example/a", marker = "x" }]\n',
    ];

    const expectedTargets = [
      [
        ["Acme_Core", null, "workspace = true"],
        ["acme-git", null, "git = https://git.example/a"],
        ["httpx", "httpx", ""],
      ],
      [
        ["Acme_Core", null, "path = ../core"],
        ["acme-git", null, "git = https://git.example/a, marker = x"],
        ["httpx", "httpx", ""],
      ],
    ];

    const actualHere = inputSources.map((sources) =>
      listTargets(
        DependencyManifests.readPyprojectManifest(
          MEMBER_TEXT + sources,
          makeContext({}),
        ),
      ),
    );

    const actualAbove = inputSources.map((sources) =>
      listTargets(
        DependencyManifests.readPyprojectManifest(
          MEMBER_TEXT,
          makeContext({ "pyproject.toml": sources }),
        ),
      ),
    );

    assert.deepEqual(actualHere, expectedTargets);
    assert.deepEqual(actualAbove, expectedTargets);
  });

  it("routes a file under a pyproject.toml that declares a uv index", () => {
    const reading = DependencyManifests.readPyprojectManifest(
      MEMBER_TEXT,
      makeContext({
        "pyproject.toml": '[[tool.uv.index]]\nurl = "https://corp.example"\n',
      }),
    );

    const expectedSource =
      "pyproject.toml declares a package index (tool.uv.index, line 1)";

    const actualSource = reading.privateSource;

    assert.equal(actualSource, expectedSource);
  });

  it("keeps the source nearest to the file, so a move there counts as added", () => {
    const reading = DependencyManifests.readPyprojectManifest(
      '[project]\ndependencies = ["acme-core"]\n',
      makeContext({
        "packages/pyproject.toml":
          '[tool.uv.sources]\nacme-core = { path = "../near" }\n',
        "pyproject.toml":
          '[tool.uv.sources]\nacme-core = { path = "../far" }\n',
      }),
    );

    const expectedSpec = "path = ../near";
    const actualSpec = reading.entries[0].spec;

    assert.equal(actualSpec, expectedSpec);
  });

  it("routes a file under a pyproject.toml that does not parse", () => {
    const reading = DependencyManifests.readPyprojectManifest(
      MEMBER_TEXT,
      makeContext({ "pyproject.toml": "[tool.uv.sources\n" }),
    );

    const expectedSource =
      "pyproject.toml does not parse, so where uv fetches from is unknown";

    const actualSource = reading.privateSource;

    assert.equal(actualSource, expectedSource);
  });

  it("routes a requirements file beside or under a pyproject.toml with a uv index", () => {
    const indexText = '[[tool.uv.index]]\nurl = "https://corp.example"\n';
    const inputPaths = ["pyproject.toml", "packages/app/pyproject.toml"];

    const expectedSources = inputPaths.map(
      (projectPath) =>
        `${projectPath} declares a package index (tool.uv.index, line 1)`,
    );

    const actualSources = inputPaths.map(
      (projectPath) =>
        DependencyManifests.readRequirementsManifest("acme==1\n", {
          ...makeContext({ [projectPath]: indexText }),
          manifestPath: "packages/app/requirements.txt",
        }).privateSource,
    );

    assert.deepEqual(actualSources, expectedSources);
  });

  it("never asks for the project's own name, which an extra may cite", () => {
    const manifests = [
      '[project]\nname = "Acme_App"\ndependencies = ["requests"]\n[project.optional-dependencies]\nall = ["acme-app[dev]"]\n',
      '[tool.poetry]\nname = "acme-app"\n[tool.poetry.dependencies]\nacme-app = "*"\n',
      '[project]\nname = "other"\ndependencies = ["acme-app"]\n',
    ];

    const expectedTargets = [["requests", null], [null], ["acme-app"]];
    const actualTargets = manifests.map((manifestText) =>
      DependencyManifests.readPyprojectManifest(
        manifestText,
        makeContext({}),
      ).entries.map(({ target }) => target),
    );

    assert.deepEqual(actualTargets, expectedTargets);
  });

  it("leaves a [project] name alone when Poetry takes it from a path", () => {
    const reading = DependencyManifests.readPyprojectManifest(
      '[project]\ndependencies = ["acme-core"]\n[tool.poetry.dependencies]\nacme-core = { path = "../core" }\n',
      makeContext({}),
    );

    const expectedTargets = [null, null];
    const actualTargets = reading.entries.map(({ target }) => target);

    assert.deepEqual(actualTargets, expectedTargets);
  });
});

describe("dependency-manifests, a Python index set outside the manifest", () => {
  const ROOT = path.resolve("/work/repo");

  // why: both Python kinds are read, so neither can miss a source the other
  // sees.
  const readSources = ({
    environment = {},
    localFiles = {},
    platform = "linux",
    files = {},
  }) => {
    const context = {
      readSibling: (filePath) => files[filePath] ?? null,
      listFiles: () => Object.keys(files),
      environment,
      rootDirectory: ROOT,
      readLocalFile: (filePath) => localFiles[filePath] ?? null,
      platform,
    };

    const sources = [
      DependencyManifests.readRequirementsManifest("acme==1\n", {
        ...context,
        manifestPath: "app/requirements.txt",
      }).privateSource,
      DependencyManifests.readPyprojectManifest(
        '[project]\ndependencies = ["acme"]\n',
        { ...context, manifestPath: "app/pyproject.toml" },
      ).privateSource,
    ];

    return sources;
  };

  it("routes both kinds on a pip or uv variable, never printing its value", () => {
    const inputEnvironments = [
      { PIP_INDEX_URL: "https://user:secret@corp.example" },
      { PIP_PYPI_URL: "https://corp.example" },
      { PIP_EXTRA_INDEX_URL: "https://pypi.org/simple https://corp.example" },
      { PIP_FIND_LINKS: "/wheels" },
      { PIP_NO_INDEX: "1" },
      { UV_INDEX: "corp=https://corp.example" },
      { UV_DEFAULT_INDEX: "https://corp.example" },
      { UV_INDEX_URL: "https://corp.example" },
      { UV_EXTRA_INDEX_URL: "https://corp.example" },
      { UV_FIND_LINKS: "/wheels" },
    ];

    const expectedSources = inputEnvironments.map((environment) => {
      const [variable] = Object.keys(environment);
      const reason = `${variable} names a package source other than PyPI`;
      return [reason, reason];
    });

    const actualSources = inputEnvironments.map((environment) =>
      readSources({ environment }),
    );

    assert.deepEqual(actualSources, expectedSources);
  });

  it("asks PyPI when a setting names PyPI itself or says no", () => {
    const inputSettings = [
      { environment: { PIP_INDEX_URL: "https://pypi.org/simple/" } },
      { environment: { PIP_NO_INDEX: "false", UV_INDEX: "" } },
      { environment: { UV_INDEX: "pypi=https://pypi.org/simple" } },
      {
        localFiles: {
          [path.join(ROOT, "uv.toml")]:
            '[[index]]\nurl = "https://pypi.org/simple"\n',
        },
      },
      {
        localFiles: {
          "/etc/pip.conf":
            "[global]\nindex-url = https://pypi.org/simple\ntimeout = 60\n",
        },
      },
      {
        environment: { HOME: "/home/me", PIP_CONFIG_FILE: "/dev/null" },
        localFiles: {
          [path.join("/home/me", ".pip", "pip.conf")]:
            "[global]\nindex-url = https://corp.example\n",
        },
      },
    ];

    const expectedSources = inputSettings.map(() => [null, null]);
    const actualSources = inputSettings.map(readSources);

    assert.deepEqual(actualSources, expectedSources);
  });

  it("routes both kinds on a pip configuration file, where each platform keeps it", () => {
    const corpConfig = "[global]\nindex-url = https://corp.example\n";
    const inputSettings = [
      ["linux", {}, "/etc/pip.conf"],
      ["linux", {}, path.join("/etc/xdg", "pip", "pip.conf")],
      ["linux", { HOME: "/h" }, path.join("/h", ".config", "pip", "pip.conf")],
      ["linux", { HOME: "/h" }, path.join("/h", ".pip", "pip.conf")],
      ["linux", { XDG_CONFIG_HOME: "/x" }, path.join("/x", "pip", "pip.conf")],
      ["linux", { VIRTUAL_ENV: "/venv" }, path.join("/venv", "pip.conf")],
      ["linux", { PIP_CONFIG_FILE: "/my/pip.conf" }, "/my/pip.conf"],
      [
        "darwin",
        { HOME: "/h" },
        path.join("/h", "Library", "Application Support", "pip", "pip.conf"),
      ],
      ["win32", { APPDATA: "/roam" }, path.join("/roam", "pip", "pip.ini")],
      ["win32", { PROGRAMDATA: "/pd" }, path.join("/pd", "pip", "pip.ini")],
    ];

    const reason =
      "a pip configuration file outside the repository names a package source other than PyPI";

    const expectedSources = inputSettings.map(() => [reason, reason]);
    const actualSources = inputSettings.map(
      ([platform, environment, configPath]) =>
        readSources({
          platform,
          environment,
          localFiles: { [configPath]: corpConfig },
        }),
    );

    assert.deepEqual(actualSources, expectedSources);
  });

  it("reads a pip file as pip does: continued, indented, CRLF, each key spelling", () => {
    const inputConfigs = [
      "[install]\nfind-links =\n    /wheels\n",
      "[global]\nextra_index_url =\n    https://pypi.org/simple\n    https://corp.example\n",
      "[global]\nno-index = yes\n",
      "[global]\r\nindex-url = https://corp.example\r\n",
      "[global]\n  index-url = https://corp.example\n",
      "[global]\ntimeout = 60\n[install]\n  --pypi-url: https://corp.example\n",
      "[global]\n# index-url = https://corp.example\nno-index = false\n",
      "[global]\nconstructor = x\n",
      "[global]\r\nindex-url = https://pypi.org/simple\r\n",
    ];

    const expectedRouted = [
      true,
      true,
      true,
      true,
      true,
      true,
      false,
      false,
      false,
    ];

    const actualRouted = inputConfigs.map(
      (config) =>
        readSources({ localFiles: { "/etc/pip.conf": config } })[0] !== null,
    );

    assert.deepEqual(actualRouted, expectedRouted);
  });

  it("routes both kinds on a uv.toml of the project, above it, of the user or of the system", () => {
    const corpConfig = 'index-url = "https://corp.example"\n';
    const tracked = { files: { "app/uv.toml": corpConfig } };
    const makeLocal = (filePath, settings = {}) => {
      const local = { ...settings, localFiles: { [filePath]: corpConfig } };
      return local;
    };

    const inputSettings = [
      tracked,
      makeLocal(path.join(ROOT, "uv.toml")),
      makeLocal(path.join(path.dirname(ROOT), "uv.toml")),
      makeLocal(path.join("/h", ".config", "uv", "uv.toml"), {
        environment: { HOME: "/h" },
      }),
      makeLocal(path.join("/etc", "uv", "uv.toml")),
      makeLocal(path.join("/roam", "uv", "uv.toml"), {
        platform: "win32",
        environment: { APPDATA: "/roam" },
      }),
      makeLocal("/my/uv.toml", {
        environment: { UV_CONFIG_FILE: "/my/uv.toml" },
      }),
    ];

    const outside = "a uv configuration file outside the repository";
    const expectedLabels = [
      "app/uv.toml",
      "uv.toml",
      ...Array.from({ length: 5 }, () => outside),
    ];

    const expectedSources = expectedLabels.map((label) => {
      const reason = `${label} names a package source other than PyPI`;
      return [reason, reason];
    });

    const actualSources = inputSettings.map(readSources);

    assert.deepEqual(actualSources, expectedSources);
  });

  it("reads each way uv.toml names a source, and routes a file that does not parse", () => {
    const inputConfigs = [
      '[[index]]\nname = "corp"\nurl = "https://corp.example"\n',
      'index = [{ url = "https://corp.example" }]\n',
      'extra-index-url = ["https://pypi.org/simple", "https://corp.example"]\n',
      'find-links = ["/wheels"]\n',
      '[pip]\nindex-url = "https://corp.example"\n',
      "no-index = true\n",
      "index-url = \n",
      "no-index = false\nlink-mode = 'copy'\n",
    ];

    const expectedRouted = [true, true, true, true, true, true, true, false];
    const actualRouted = inputConfigs.map(
      (config) => readSources({ files: { "uv.toml": config } })[0] !== null,
    );

    assert.deepEqual(actualRouted, expectedRouted);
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
    'remote = { git = "https://specdrivenguide.org/remote" }',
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
      ["local", "path = ../local", null, 6, "a path dependency"],
      [
        "remote",
        "git = https://specdrivenguide.org/remote",
        null,
        7,
        "a git dependency",
      ],
      [
        "internal",
        "registry = company",
        null,
        8,
        "a dependency on the registry company",
      ],
      [
        "shared",
        "workspace = true",
        null,
        9,
        "a dependency the workspace declares",
      ],
      [
        "mirrored",
        "registry-index = sparse+https://x",
        null,
        10,
        "a dependency on a registry named by its address",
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

describe("dependency-manifests, a dependency moved to another source", () => {
  it("counts a Cargo or Poetry name as added when its address changes, and names no address", () => {
    const readCargo = (source) =>
      DependencyManifests.readCargoManifest(
        `[dependencies]\nacme = { ${source} }\n`,
      );

    const readPoetry = (source) =>
      DependencyManifests.readPyprojectManifest(
        `[tool.poetry.dependencies]\nacme = { ${source} }\n`,
      );

    const gitA = 'git = "https://git.example/a"';
    const gitB = 'git = "https://git.example/b"';
    const inputMoves = [
      [readCargo, gitA, gitB],
      [readCargo, `path = "../acme", ${gitA}`, `path = "../acme", ${gitB}`],
      [readCargo, 'path = "../acme"', 'path = "../other"'],
      [readCargo, gitA, `${gitA}, features = ["full"]`],
      [readPoetry, gitA, gitB],
      [
        readPoetry,
        'url = "https://a.example/x.whl"',
        'url = "https://b.example/x.whl"',
      ],
      [readPoetry, gitA, gitA],
    ];

    const git = ["a git dependency"];
    const localPath = ["a path dependency"];
    const expectedReasons = [
      git,
      localPath,
      localPath,
      [],
      ["a dependency with a git key"],
      ["a dependency with a url key"],
      [],
    ];

    const actualReasons = inputMoves.map(([read, before, after]) =>
      DependencyManifests.listAddedEntries(
        read(before).entries,
        read(after).entries,
      ).map(({ skipReason }) => skipReason),
    );

    assert.deepEqual(actualReasons, expectedReasons);
  });

  it("counts a Poetry name as added when one of its constraints moves", () => {
    const readPoetry = (address) =>
      DependencyManifests.readPyprojectManifest(
        `[tool.poetry.dependencies]\nacme = [{ path = "../acme" }, { git = "${address}" }]\n`,
      ).entries;

    const added = DependencyManifests.listAddedEntries(
      readPoetry("https://git.example/a"),
      readPoetry("https://git.example/b"),
    );

    const expectedNames = ["acme"];
    const actualNames = added.map(({ name }) => name);

    assert.deepEqual(actualNames, expectedNames);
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
    "module specdrivenguide.org/demo",
    "",
    "go 1.22",
    "",
    "require (",
    "\tgithub.com/BurntSushi/toml v1.3.2 // indirect",
    '\t"golang.org/x/text" v0.14.0',
    "\tcorp.example/lib v1.0.0",
    "\tgithub.com/acme/private/tool v0.1.0",
    "\tgithub.com/acme/public v0.2.0",
    "\t// specdrivenguide.org/commented-in-block v1.0.0",
    ")",
    "// require specdrivenguide.org/commented v1.0.0",
    "",
    "require specdrivenguide.org/old v1.0.0 // a single line",
    "require specdrivenguide.org/pinned v1.0.0",
    "require specdrivenguide.org/parent v1.0.0",
    "require specdrivenguide.org/forked v1.0.0",
    "",
    "replace specdrivenguide.org/old => ./old",
    "replace golang.org/x/text v0.14.0 => github.com/fork/text v0.14.1",
    "replace specdrivenguide.org/pinned v9.9.9 => ../pinned",
    "replace specdrivenguide.org/parent => ..",
    "replace specdrivenguide.org/forked => ./forked",
    "replace specdrivenguide.org/forked v1.0.0 => github.com/fork/forked v1.0.1",
    "exclude specdrivenguide.org/excluded v1.0.0",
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
      [
        "specdrivenguide.org/old",
        "v1.0.0",
        "a module replaced by a folder",
        15,
      ],
      [
        "specdrivenguide.org/pinned",
        "v1.0.0",
        "specdrivenguide.org/pinned",
        16,
      ],
      [
        "specdrivenguide.org/parent",
        "v1.0.0",
        "a module replaced by a folder",
        17,
      ],
      ["specdrivenguide.org/forked", "v1.0.0", "github.com/fork/forked", 18],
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

describe("dependency-manifests, a pom.xml under a parent in the repository", () => {
  const REPOSITORIES =
    "\n<repositories><repository><id>corp</id></repository></repositories>";

  const makePom = ({ name, parent = "", body = "" }) =>
    `<project>${parent}<groupId>com.acme</groupId><artifactId>${name}</artifactId>${body}</project>`;

  const makeParent = (name, relativePath = "") =>
    `<parent><groupId>com.acme</groupId><artifactId>${name}</artifactId><version>1</version>${relativePath}</parent>`;

  const readSource = (siblings, manifestPath = "apps/web/pom.xml") => {
    const source = DependencyManifests.readPomManifest(siblings[manifestPath], {
      manifestPath,
      readSibling: (filePath) => siblings[filePath] ?? null,
      listFiles: () => [],
      environment: {},
      rootDirectory: "",
      readLocalFile: () => null,
      platform: "linux",
    }).privateSource;

    return source;
  };

  it("routes the child through its parent, found by default, by path or by folder, however far up", () => {
    const company = makePom({ name: "company", body: REPOSITORIES });
    const childOf = (relativePath) =>
      makePom({ name: "web", parent: makeParent("company", relativePath) });

    const inputRepositories = [
      { "apps/web/pom.xml": childOf(""), "apps/pom.xml": company },
      {
        "apps/web/pom.xml": childOf(
          "<relativePath>../../build/parent.xml</relativePath>",
        ),
        "build/parent.xml": company,
      },
      {
        "apps/web/pom.xml": childOf("<relativePath>../..</relativePath>"),
        "pom.xml": company,
      },
      {
        "apps/web/pom.xml": makePom({
          name: "web",
          parent: makeParent("apps"),
        }),
        "apps/pom.xml": makePom({
          name: "apps",
          parent: makeParent("company"),
        }),
        "pom.xml": company,
      },
    ];

    const expectedSources = [
      "its parent apps/pom.xml declares its own repositories (line 2)",
      "its parent build/parent.xml declares its own repositories (line 2)",
      "its parent pom.xml declares its own repositories (line 2)",
      "its parent pom.xml declares its own repositories (line 2)",
    ];

    const actualSources = inputRepositories.map((siblings) =>
      readSource(siblings),
    );

    assert.deepEqual(actualSources, expectedSources);
  });

  it("stops at an empty relativePath, the repository's edge, a loop and a pom that is not the parent", () => {
    const company = makePom({ name: "company", body: REPOSITORIES });
    const childOf = (relativePath) =>
      makePom({ name: "web", parent: makeParent("company", relativePath) });

    const inputRepositories = [
      {
        "apps/web/pom.xml": childOf("<relativePath/>"),
        "apps/pom.xml": company,
      },
      {
        "apps/web/pom.xml": childOf("<relativePath></relativePath>"),
        "apps/pom.xml": company,
      },
      {
        "apps/web/pom.xml": childOf(
          "<relativePath>../../../company/pom.xml</relativePath>",
        ),
        "company/pom.xml": company,
      },
      {
        "apps/web/pom.xml": makePom({
          name: "web",
          parent: makeParent("apps"),
        }),
        "apps/pom.xml": makePom({
          name: "apps",
          parent: makeParent("web", "<relativePath>web</relativePath>"),
        }),
      },
      {
        "apps/web/pom.xml": makePom({
          name: "web",
          parent: makeParent("boot"),
        }),
        "apps/pom.xml": company,
      },
      {
        "apps/web/pom.xml": makePom({ name: "web" }),
        "apps/pom.xml": company,
      },
    ];

    const expectedSources = inputRepositories.map(() => null);
    const actualSources = inputRepositories.map((siblings) =>
      readSource(siblings),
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
