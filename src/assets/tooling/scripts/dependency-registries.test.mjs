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
  it("refuses a name npm would never accept before asking", () => {
    const inputNames = ["left-pad", "@scope/name", "--userconfig", "Bad Name"];
    const expectedValidity = [true, true, false, false];
    const actualValidity = inputNames.map((name) =>
      DependencyRegistries.ADAPTERS.npm.isValidName(name),
    );

    assert.deepEqual(actualValidity, expectedValidity);
  });
});
