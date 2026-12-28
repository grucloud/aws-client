import assert from "node:assert/strict";
import { test } from "node:test";
import {
  callProp,
  get,
  gt,
  noop,
  pick,
  pipe,
  reject,
  size,
  switchCase,
  tap,
} from "riocuru";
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

const stubStatuses = stub((url) => pipe(statuses, get([url]), respond));

test("publishes only the versions which npm does not have", (context) =>
  pipe(
    { context, published: [] },
    tap(pipe(get("context"), stubStatuses)),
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

test("retries with exponential backoff when publish fails transiently", (context) =>
  pipe(
    { context, waits: [], published: [], attempts: [] },
    tap(pipe(get("context"), stubStatuses)),
    tap(({ waits, published, attempts }) =>
      pipe(
        packages,
        publishPackages({
          publish: ({ name }) =>
            pipe(
              attempts,
              tap(callProp("push", name)),
              size,
              switchCase(
                gt(3),
                () => reject(new Error("429 Too Many Requests")),
                () => published.push(name),
              ),
            ),
          maxAttempts: 4,
          baseDelay: 100,
          wait: (ms) => waits.push(ms),
        }),
      ),
    ),
    pick(["published", "waits"]),
    expect({ published: ["@grucloud/new"], waits: [100, 200] }),
  ));

test("rejects after exhausting retry attempts", (context) =>
  pipe(
    { context, waits: [] },
    tap(pipe(get("context"), stubStatuses)),
    tap(({ waits }) =>
      assert.rejects(
        pipe(
          packages,
          publishPackages({
            publish: () => reject(new Error("429 Too Many Requests")),
            maxAttempts: 3,
            baseDelay: 50,
            wait: (ms) => waits.push(ms),
          }),
        ),
        /429 Too Many Requests/,
      ),
    ),
    get("waits"),
    expect([50, 100]),
  ));
