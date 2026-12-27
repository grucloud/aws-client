import test from "node:test";
import assert from "node:assert/strict";
import { setImmediate } from "node:timers/promises";
import {
  pipe,
  tap,
  map,
  first,
  eq,
  get,
  callProp,
  switchCase,
  reject,
} from "riocuru";
import { sts } from "@grucloud/aws-client-sts/all";
import { config, expect } from "../../../test/mock.js";

const start = Date.parse("2026-01-01T00:00:00Z");

const minutes = (count) => count * 60e3;

const at = (count) => new Date(start + minutes(count));

const xml =
  "<GetCallerIdentityResponse><GetCallerIdentityResult/></GetCallerIdentityResponse>";

// A client whose provider counts its calls: the nth one returns the key KEYn.
const setup = ({ provide, state = { now: 0, calls: 0, keys: [] } }) => ({
  state,
  send: sts({
    ...config,
    clock: () => at(state.now),
    credentials: pipe(() => (state.calls += 1), provide),
    fetch: (...[, { headers }]) =>
      pipe(
        headers,
        get("authorization"),
        callProp("match", /KEY\d+/),
        first,
        tap((key) => state.keys.push(key)),
        () => new Response(xml),
      ),
  }),
});

const key = (call) => ({ accessKeyId: "KEY" + call, secretAccessKey: "s" });

const sendAt = ({ state, send }) =>
  pipe(
    tap((now) => (state.now = now)),
    () => "GetCallerIdentity",
    send,
  );

test("credentials are kept until 5 minutes before their expiration", () =>
  pipe(
    { provide: (call) => ({ ...key(call), expiration: at(call * 60) }) },
    setup,
    tap((client) =>
      pipe([0, 30, 54, 55, 114, 115], map.series(sendAt(client))),
    ),
    get("state.keys"),
    expect(["KEY1", "KEY1", "KEY1", "KEY2", "KEY2", "KEY3"]),
  ));

test("an expiration given as text", () =>
  pipe(
    {
      provide: (call) => ({ ...key(call), expiration: "2026-01-01T01:00:00Z" }),
    },
    setup,
    tap((client) => pipe([0, 54, 55], map.series(sendAt(client)))),
    get("state.keys"),
    expect(["KEY1", "KEY1", "KEY2"]),
  ));

test("requests sent at the same time share one call of the provider", () =>
  pipe(
    {
      provide: pipe(
        tap(() => setImmediate()),
        (call) => ({ ...key(call), expiration: at(call * 60) }),
      ),
    },
    setup,
    tap((client) => pipe([0, 0, 0], map(sendAt(client)))),
    tap((client) => pipe([55, 55, 55], map(sendAt(client)))),
    get("state.keys"),
    expect(["KEY1", "KEY1", "KEY1", "KEY2", "KEY2", "KEY2"]),
  ));

test("credentials without expiration are asked for each request", () =>
  pipe(
    { provide: key },
    setup,
    tap((client) => pipe([0, 1], map.series(sendAt(client)))),
    get("state.keys"),
    expect(["KEY1", "KEY2"]),
  ));

test("an error of the provider is not kept", () =>
  pipe(
    {
      provide: switchCase(
        eq(1),
        () => reject(new Error("no token")),
        (call) => ({ ...key(call), expiration: at(60) }),
      ),
    },
    setup,
    tap((client) => assert.rejects(() => sendAt(client)(0), /no token/)),
    tap((client) => sendAt(client)(1)),
    get("state.keys"),
    expect(["KEY2"]),
  ));

test("each client has its own credentials", () =>
  pipe(
    ["A", "B"],
    map((name) =>
      pipe(
        { provide: () => ({ ...key(name.charCodeAt(0)), expiration: at(60) }) },
        setup,
        tap((client) => sendAt(client)(0)),
        get("state.keys"),
      ),
    ),
    expect([["KEY65"], ["KEY66"]]),
  ));
