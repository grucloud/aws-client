import assert from "node:assert/strict";
import { test } from "node:test";
import { callProp, get, noop, pipe, tap } from "riocuru";
import { publishPackages } from "../publish.js";

const expect = (expected) => (value) => assert.deepEqual(value, expected);

const packages = [
  { name: "@grucloud/old", version: "0.1.0" },
  { name: "@grucloud/new", version: "0.2.0" },
];

const statuses = {
  "https://registry.npmjs.org/@grucloud%2fold/0.1.0": 200,
  "https://registry.npmjs.org/@grucloud%2fnew/0.2.0": 404,
};

const respond = (status) => new Response(null, { status });

const stub = (reply) =>
  tap(
    pipe(
      get("mock"),
      tap(callProp("method", console, "log", noop)),
      callProp("method", globalThis, "fetch", reply),
    ),
  );

const publishWith = (published) =>
  publishPackages(({ name }) => published.push(name));

test("publishes only the versions which npm does not have", (context) =>
  pipe(
    { context, published: [] },
    tap(
      pipe(
        get("context"),
        stub((url) => pipe(statuses, get([url]), respond)),
      ),
    ),
    tap(({ published }) => publishWith(published)(packages)),
    get("published"),
    expect(["@grucloud/new"]),
  ));

test("publishes nothing when the registry does not answer", (context) =>
  assert.rejects(
    pipe(
      context,
      stub(() => respond(503)),
      () => packages,
      publishPackages(() => assert.fail("unexpected publish")),
    ),
    /registry request for @grucloud\/old failed with code 503/,
  ));
