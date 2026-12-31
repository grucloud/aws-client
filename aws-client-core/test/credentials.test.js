import test from "node:test";
import { setImmediate } from "node:timers/promises";
import { applyTo, assign, get, map, pipe, tap } from "riocuru";
import { cacheCredentials } from "../credentials.js";
import { expect } from "../../test/mock.js";

const FORCE = { forceRefresh: true };

// Each call of the provider waits for its answer.
const createProvider = ({ calls }) =>
  pipe(
    () => Promise.withResolvers(),
    tap((call) => {
      calls.push(call);
    }),
    get("promise"),
  );

const SETTINGS = { clock: Date.now, keepPermanent: true };

const createCredentials = (context) =>
  pipe(SETTINGS, cacheCredentials, applyTo(createProvider(context)));

const createContext = pipe(
  (order) => ({ order, calls: [] }),
  assign({ credentials: createCredentials }),
);

const startAll = ({ credentials }) => [
  credentials(),
  credentials(FORCE),
  credentials(FORCE),
  credentials(),
];

// The calls get their answers in this order, one after the other.
const answerAll = tap(({ order, calls }) =>
  pipe(
    order,
    map.series(
      pipe(
        tap((index) => calls[index].resolve({ accessKeyId: `KEY${index}` })),
        () => setImmediate(),
      ),
    ),
  ),
);

const waitAll = (promises) => Promise.all(promises);

const race = pipe(
  createContext,
  // In a function: a pipeline would wait for the promises.
  assign({ started: pipe(startAll, (promises) => () => promises) }),
  answerAll,
  assign({ results: pipe(get("started"), applyTo(), waitAll) }),
  assign({ kept: pipe(get("credentials"), applyTo()) }),
  ({ calls, results, kept }) => ({
    calls: calls.length,
    keys: results.map(get("accessKeyId")),
    kept: kept.accessKeyId,
  }),
);

const EXPECTED = {
  calls: 2,
  keys: ["KEY0", "KEY1", "KEY1", "KEY1"],
  kept: "KEY1",
};

test("forceRefresh does not take the answer of a call already sent", () =>
  pipe([0, 1], race, expect(EXPECTED)));

test("a late answer does not replace the one of forceRefresh", () =>
  pipe([1, 0], race, expect(EXPECTED)));

const SAME = { accessKeyId: "SAME", expiration: new Date(Date.now() + 1e9) };

// The provider is in a function: a pipeline would call it.
const createSame = pipe(
  () => ({ time: 0, calls: [] }),
  (state) => ({
    state,
    provider: pipe(
      { clock: () => state.time, canInvalidate: true },
      cacheCredentials,
      applyTo(
        pipe(
          () => state.calls.push("call"),
          () => SAME,
        ),
      ),
    ),
  }),
);

// Loads the credentials, then AWS refuses them. Gives the number of calls of the source.
const refuseAt =
  ({ state, provider }) =>
  (time) =>
    pipe(
      { state, provider },
      tap(({ state }) => {
        state.time = time;
      }),
      tap(({ provider }) => provider()),
      tap(({ provider }) => provider.invalidate({ accessKeyId: "OTHER" })),
      tap(({ provider }) => provider.invalidate({ accessKeyId: "SAME" })),
      get("state.calls.length"),
    );

test("a source which gives the refused key again is asked once a minute", () =>
  pipe(
    {},
    createSame,
    (context) => pipe([0, 0, 30e3, 61e3, 61e3], map.series(refuseAt(context))),
    expect([1, 2, 2, 2, 3]),
  ));
