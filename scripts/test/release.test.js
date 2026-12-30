import assert from "node:assert/strict";
import test from "node:test";
import { pipe, map, get } from "riocuru";
import { plan } from "../release.js";

const workspaces = [
  {
    dir: "types",
    manifest: { name: "types", version: "0.1.1", files: ["*.d.ts"] },
  },
  {
    dir: "clients/demo",
    manifest: {
      name: "demo",
      version: "0.1.2",
      files: ["*.js"],
      peerDependencies: { types: "^0.1.0" },
    },
  },
  {
    dir: "consumer",
    manifest: {
      name: "consumer",
      version: "1.0.0",
      files: ["*.js"],
      dependencies: { demo: "^0.1.0" },
    },
  },
];

const versions = map(({ manifest }) => [manifest.name, manifest.version]);
const expect = (expected) => (actual) => assert.deepEqual(actual, expected);
const changes = (kind) => ({
  workspaces,
  paths: ["types/demo.d.ts"],
  kind,
});

test("minor widens a peer range and patch bumps only affected consumers", () =>
  pipe(
    "minor",
    changes,
    plan,
    get("1.manifest"),
    expect({
      ...workspaces[1].manifest,
      version: "0.1.3",
      peerDependencies: { types: "^0.1.0 || ^0.2.0" },
    }),
  ));

test("compatible patch leaves dependents alone", () =>
  pipe("patch", changes, plan, versions, expect([["types", "0.1.2"]])));

test("major propagates dependency changes without bumping direct packages twice", () =>
  pipe(
    {
      workspaces,
      kind: "major",
      paths: ["clients/demo/index.js", "types/demo.d.ts"],
    },
    plan,
    versions,
    expect([
      ["types", "1.0.0"],
      ["demo", "1.0.0"],
      ["consumer", "1.0.1"],
    ]),
  ));

test("ignore root and test-only edits", () =>
  pipe(
    {
      workspaces,
      kind: "minor",
      paths: ["scripts/release.js", "clients/demo/test/sdk.test.js"],
    },
    plan,
    expect([]),
  ));
