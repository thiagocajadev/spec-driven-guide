import { describe, it } from "node:test";
import assert from "node:assert/strict";

import { DependencyRegistries } from "./dependency-registries.mjs";

// why: the registry is injected, so the suite never reaches the network.
function makeFetch(status, bodyText) {
  const fetchUrl = async () => ({ status, text: async () => bodyText });
  return fetchUrl;
}

const readCreated = (bodyText) => {
  const body = DependencyRegistries.parseJson(bodyText);
  const fields = body === null ? null : { createdAt: body.created };
  return fields;
};

describe("dependency-registries, an HTTPS registry's answer", () => {
  it("reads found, missing, refused and unreachable from the status", async () => {
    const fetchers = [
      makeFetch(200, JSON.stringify({ created: "2014-03-14T00:00:00Z" })),
      makeFetch(404, ""),
      makeFetch(410, ""),
      makeFetch(403, ""),
      makeFetch(500, ""),
      makeFetch(200, "not json"),
      async () => {
        throw Object.assign(new Error("offline"), {
          cause: { code: "ENOTFOUND" },
        });
      },
    ];

    const expectedOutcomes = [
      ["found", "2014-03-14T00:00:00Z"],
      ["missing", undefined],
      ["missing", undefined],
      ["unverifiable", "HTTP 403"],
      ["unreachable", "HTTP 500"],
      ["unreachable", "HTTP 200"],
      ["unreachable", "ENOTFOUND"],
    ];

    const actualOutcomes = [];

    for (const fetchUrl of fetchers) {
      const answer = await DependencyRegistries.askHttpRegistry({
        url: "https://registry.example/x",
        fetchUrl,
        readBody: readCreated,
      });

      actualOutcomes.push([answer.outcome, answer.createdAt ?? answer.detail]);
    }

    assert.deepEqual(actualOutcomes, expectedOutcomes);
  });

  it("sends a read-only GET with a timeout and the headers given", async () => {
    const actualRequests = [];
    const fetchUrl = async (url, init) => {
      actualRequests.push({
        url,
        method: init.method,
        hasSignal: init.signal instanceof AbortSignal,
        headers: init.headers,
      });

      const response = { status: 404, text: async () => "" };
      return response;
    };

    await DependencyRegistries.askHttpRegistry({
      url: "https://registry.example/x",
      fetchUrl,
      headers: { "User-Agent": "tool" },
      readBody: readCreated,
    });

    const expectedRequests = [
      {
        url: "https://registry.example/x",
        method: "GET",
        hasSignal: true,
        headers: { "User-Agent": "tool" },
      },
    ];

    assert.deepEqual(actualRequests, expectedRequests);
  });

  it("reads a redirect off HTTPS as no answer", async () => {
    const answer = await DependencyRegistries.askHttpRegistry({
      url: "https://registry.example/x",
      fetchUrl: async () => ({
        status: 200,
        url: "http://registry.example/x",
        text: async () => "{}",
      }),
      readBody: readCreated,
    });

    const expectedAnswer = {
      outcome: "unreachable",
      detail: "redirected off HTTPS",
    };

    const actualAnswer = answer;

    assert.deepEqual(actualAnswer, expectedAnswer);
  });
});

describe("dependency-registries, the npm adapter", () => {
  it("asks about an old name written with capitals", () => {
    const inputNames = ["JSONStream", "@Scope/Name", "--JSONStream"];
    const expectedValidity = [true, true, false];
    const actualValidity = inputNames.map((name) =>
      DependencyRegistries.ADAPTERS.npm.isValidName(name),
    );

    assert.deepEqual(actualValidity, expectedValidity);
  });

  it("starts npm in the folder whose .npmrc applies", () => {
    const actualCalls = [];
    const spawnNpm = (executable, npmArguments, options) => {
      actualCalls.push([npmArguments.slice(-4), options.cwd]);

      const npmOutcome = { status: 0, stdout: '{"name":"left-pad"}' };
      return npmOutcome;
    };

    DependencyRegistries.readNpmRegistry("left-pad", {
      registryFolder: "/work/app",
      spawnNpm,
    });

    const expectedCalls = [
      [["--", "left-pad", "name", "time.created"], "/work/app"],
    ];

    assert.deepEqual(actualCalls, expectedCalls);
  });

  it("refuses a name npm would never accept before asking", () => {
    const inputNames = ["left-pad", "@scope/name", "--userconfig", "Bad Name"];
    const expectedValidity = [true, true, false, false];
    const actualValidity = inputNames.map((name) =>
      DependencyRegistries.ADAPTERS.npm.isValidName(name),
    );

    assert.deepEqual(actualValidity, expectedValidity);
  });
});

describe("dependency-registries, the PyPI adapter", () => {
  it("asks pypi.org for the normalized name and reads the oldest upload", async () => {
    const actualUrls = [];
    const fetchUrl = async (url) => {
      actualUrls.push(url);

      const response = {
        status: 200,
        text: async () =>
          JSON.stringify({
            info: { name: "demo" },
            releases: {
              "2.0": [{ upload_time_iso_8601: "2020-01-01T00:00:00Z" }],
              "1.0": [{ upload_time_iso_8601: "2011-02-14T08:49:42Z" }],
              "0.0": [],
            },
          }),
      };

      return response;
    };

    const answer = await DependencyRegistries.ADAPTERS.pypi.lookUp("demo", {
      fetchUrl,
    });

    const expectedResult = [
      ["https://pypi.org/pypi/demo/json"],
      { outcome: "found", createdAt: "2011-02-14T08:49:42Z" },
    ];

    const actualResult = [actualUrls, answer];

    assert.deepEqual(actualResult, expectedResult);
  });

  it("reads a body without the project's info as no answer", () => {
    const inputBodies = ['{"message": "x"}', "[]", "{}"];
    const expectedFields = [null, null, null];
    const actualFields = inputBodies.map((body) =>
      DependencyRegistries.readPypiBody(body),
    );

    assert.deepEqual(actualFields, expectedFields);
  });

  it("accepts only a normalized PyPI name", () => {
    const inputNames = ["requests", "my-pkg-name", "My_Pkg", "-x", "a b"];
    const expectedValidity = [true, true, false, false, false];
    const actualValidity = inputNames.map((name) =>
      DependencyRegistries.ADAPTERS.pypi.isValidName(name),
    );

    assert.deepEqual(actualValidity, expectedValidity);
  });
});

describe("dependency-registries, the crates.io adapter", () => {
  it("asks crates.io with the tool's User-Agent and reads the first publish", async () => {
    const actualRequests = [];
    const fetchUrl = async (url, options) => {
      actualRequests.push([url, options.headers["User-Agent"]]);

      const response = {
        status: 200,
        text: async () =>
          JSON.stringify({
            crate: { id: "serde", created_at: "2014-12-05T20:20:39Z" },
          }),
      };

      return response;
    };

    const answer = await DependencyRegistries.ADAPTERS.crates.lookUp("Serde", {
      fetchUrl,
      wait: async () => {},
    });

    const expectedResult = [
      [
        [
          "https://crates.io/api/v1/crates/Serde",
          "spec-driven-guide check-dependencies (https://specdrivenguide.org)",
        ],
      ],
      { outcome: "found", createdAt: "2014-12-05T20:20:39Z" },
    ];

    const actualResult = [actualRequests, answer];

    assert.deepEqual(actualResult, expectedResult);
  });

  it("reads a body without the crate as no answer, and accepts only a crates.io name", () => {
    const inputBodies = ['{"errors": []}', "[]", "not json"];
    const inputNames = [
      "serde_json",
      "Serde-1",
      "1crate",
      "-x",
      "a b",
      "",
      `a${"b".repeat(63)}`,
      `a${"b".repeat(64)}`,
    ];

    const expectedResult = [
      [null, null, null],
      [true, true, false, false, false, false, true, false],
    ];

    const actualResult = [
      inputBodies.map((body) => DependencyRegistries.readCratesBody(body)),
      inputNames.map((name) =>
        DependencyRegistries.ADAPTERS.crates.isValidName(name),
      ),
    ];

    assert.deepEqual(actualResult, expectedResult);
  });

  it("waits the interval between two lookups of a paced registry", async () => {
    const actualDelays = [];
    const pacedLookUp = DependencyRegistries.paceLookUp(1000, async () => ({
      outcome: "found",
    }));

    const wait = async (delay) => actualDelays.push(delay);
    await pacedLookUp("first", { wait, now: () => 5000 });
    await pacedLookUp("second", { wait, now: () => 5300 });
    await pacedLookUp("third", { wait, now: () => 9000 });

    const expectedResult = [0, 700, 0];
    const actualResult = actualDelays;

    assert.deepEqual(actualResult, expectedResult);
  });
});

describe("dependency-registries, the Go proxy adapter", () => {
  it("asks the proxy with each capital letter escaped, and reads an empty list as found", async () => {
    const actualUrls = [];
    const fetchUrl = async (url) => {
      actualUrls.push(url);

      const response = { status: 200, text: async () => "" };
      return response;
    };

    const answer = await DependencyRegistries.ADAPTERS.go.lookUp(
      "github.com/BurntSushi/toml",
      { fetchUrl },
    );

    const expectedResult = [
      ["https://proxy.golang.org/github.com/!burnt!sushi/toml/@v/list"],
      { outcome: "found" },
      true,
    ];

    const actualResult = [
      actualUrls,
      answer,
      DependencyRegistries.ADAPTERS.go.isMissingWarned,
    ];

    assert.deepEqual(actualResult, expectedResult);
  });

  it("accepts only a module path go downloads", () => {
    const inputNames = [
      "github.com/BurntSushi/toml",
      "golang.org/x/text",
      "gopkg.in/yaml.v3",
      "specdrivenguide.org/a/v2",
      "mycompany/internal",
      "Example.com/x",
      "specdrivenguide.org/../x",
      "specdrivenguide.org/./x",
      "-x.com/y",
      "specdrivenguide.org/a b",
    ];

    const expectedValidity = [
      true,
      true,
      true,
      true,
      false,
      false,
      false,
      false,
      false,
      false,
    ];

    const actualValidity = inputNames.map((name) =>
      DependencyRegistries.ADAPTERS.go.isValidName(name),
    );

    assert.deepEqual(actualValidity, expectedValidity);
  });
});

describe("dependency-registries, the Maven Central and NuGet adapters", () => {
  it("asks each registry at its own path and reads only its own body as an answer", async () => {
    const actualUrls = [];
    const makeFetchFor = (bodyText) => async (url) => {
      actualUrls.push(url);

      const response = { status: 200, text: async () => bodyText };
      return response;
    };

    const answers = [
      await DependencyRegistries.ADAPTERS.maven.lookUp(
        "com.google.guava:guava",
        {
          fetchUrl: makeFetchFor(
            '<?xml version="1.0"?>\n<metadata>\n</metadata>',
          ),
        },
      ),
      await DependencyRegistries.ADAPTERS.maven.lookUp("a.b:c", {
        fetchUrl: makeFetchFor("<html>a login page</html>"),
      }),
      await DependencyRegistries.ADAPTERS.nuget.lookUp("Newtonsoft.Json", {
        fetchUrl: makeFetchFor('{"versions": ["13.0.3"]}'),
      }),
      await DependencyRegistries.ADAPTERS.nuget.lookUp("X", {
        fetchUrl: makeFetchFor("{}"),
      }),
    ];

    const expectedResult = [
      [
        "https://repo1.maven.org/maven2/com/google/guava/guava/maven-metadata.xml",
        "https://repo1.maven.org/maven2/a/b/c/maven-metadata.xml",
        "https://api.nuget.org/v3-flatcontainer/newtonsoft.json/index.json",
        "https://api.nuget.org/v3-flatcontainer/x/index.json",
      ],
      ["found", "unreachable", "found", "unreachable"],
    ];

    const actualResult = [actualUrls, answers.map(({ outcome }) => outcome)];

    assert.deepEqual(actualResult, expectedResult);
  });

  it("accepts only Maven coordinates and a NuGet id", () => {
    const inputs = [
      ["maven", "com.google.guava:guava"],
      ["maven", "guava"],
      ["maven", "com..evil:x"],
      ["maven", "com.x:.hidden"],
      ["maven", "a:b:c"],
      ["nuget", "Newtonsoft.Json"],
      ["nuget", "a b"],
      ["nuget", ".x"],
      ["nuget", `a${"b".repeat(99)}`],
      ["nuget", `a${"b".repeat(100)}`],
    ];

    const expectedValidity = [
      true,
      false,
      false,
      false,
      false,
      true,
      false,
      false,
      true,
      false,
    ];

    const actualValidity = inputs.map(([ecosystem, name]) =>
      DependencyRegistries.ADAPTERS[ecosystem].isValidName(name),
    );

    assert.deepEqual(actualValidity, expectedValidity);
  });
});
