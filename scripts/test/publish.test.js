import assert from "node:assert/strict";
import { test } from "node:test";
import { setImmediate as nextTurn } from "node:timers/promises";
import {
  all,
  callProp,
  eq,
  get,
  gt,
  noop,
  pick,
  pipe,
  pluck,
  reject,
  size,
  slice,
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

const record = (list) => (value) => list.push(value);

const nextResponse = pipe(callProp("shift"), respond);

const firstPackage = [packages[0]];

test("continues to the next package when npm confirms a failed publish", (context) =>
  pipe(
    { context, attempts: [], checks: [], responses: [404, 404, 200] },
    tap(({ context, checks, responses }) =>
      pipe(
        context,
        stub(pipe(tap(record(checks)), () => nextResponse(responses))),
      ),
    ),
    tap(({ attempts }) =>
      pipe(
        packages,
        publishPackages({
          publish: pipe(
            get("name"),
            tap(record(attempts)),
            switchCase(
              eq("@grucloud/old"),
              () => reject(new Error("duplicate")),
              noop,
            ),
          ),
          wait: assert.fail,
        }),
      ),
    ),
    pick(["attempts", "checks"]),
    expect({
      attempts: ["@grucloud/old", "@grucloud/new"],
      checks: [
        "https://registry.npmjs.org/@grucloud%2fold/0.1.0",
        "https://registry.npmjs.org/@grucloud%2fnew/0.2.0",
        "https://registry.npmjs.org/@grucloud%2fold/0.1.0",
      ],
    }),
  ));

test("rechecks even the final failed publish attempt", (context) =>
  pipe(
    [404, 404, 200],
    tap((responses) =>
      pipe(
        context,
        stub(() => nextResponse(responses)),
      ),
    ),
    tap(() =>
      pipe(
        firstPackage,
        publishPackages({
          publish: () => reject(new Error("connection lost")),
          maxAttempts: 2,
          wait: noop,
        }),
      ),
    ),
    expect([]),
  ));

test("stops if npm cannot confirm the version after a publish failure", (context) =>
  pipe(
    [404, 503],
    tap((responses) =>
      pipe(
        context,
        stub(() => nextResponse(responses)),
      ),
    ),
    () =>
      assert.rejects(
        pipe(
          firstPackage,
          publishPackages({
            publish: () => reject(new Error("connection lost")),
            wait: assert.fail,
          }),
        ),
        /registry request for @grucloud\/old failed with code 503/,
      ),
  ));

const CLIENTS = Array.from({ length: 20 }, (_, index) => ({
  name: `@grucloud/client-${index}`,
  version: "0.1.0",
}));

// The shared packages are the last ones, to check that they are published first.
const PACKAGES = [
  ...CLIENTS,
  { name: "@grucloud/aws-client-core", version: "0.1.0" },
  { name: "@grucloud/node-config-provider", version: "0.1.0" },
];

// Keeps how many packages are being published when each one starts.
const start = ({ running, starts, name }) => {
  running.add(name);
  starts.push({ name, count: running.size });
};

const trackPublish = (state) =>
  pipe(
    ({ name }) => ({ ...state, name }),
    tap(start),
    tap(() => nextTurn()),
    ({ running, name }) => running.delete(name),
  );

const toState = (context) => ({ context, running: new Set(), starts: [] });

test(
  "publishes the shared packages one by one, then the others eight at a time",
  pipe(
    toState,
    tap(
      pipe(
        get("context"),
        stub(() => respond(404)),
      ),
    ),
    tap((state) => pipe(PACKAGES, publishPackages(pipe(state, trackPublish)))),
    get("starts"),
    tap(
      pipe(
        slice(0, 2),
        expect([
          { name: "@grucloud/aws-client-core", count: 1 },
          { name: "@grucloud/node-config-provider", count: 1 },
        ]),
      ),
    ),
    pluck("count"),
    all({ total: size, most: (counts) => Math.max(...counts) }),
    expect({ total: 22, most: 8 }),
  ),
);
