import test from "node:test";
import assert from "node:assert/strict";
import {
  pipe,
  all,
  applyTo,
  eq,
  get,
  map,
  reject,
  tap,
  tryCatch,
  when,
} from "riocuru";
import { loadConfig } from "@grucloud/node-config-provider";
import "../../test/fakeAwsEnv.js";

const expect = (expected) => (value) => assert.deepEqual(value, expected);

test("without file, variable and default, loadConfig finds nothing", () =>
  pipe(
    { configFileSelector: get("region") },
    loadConfig,
    applyTo(),
    expect(undefined),
  ));

// Rejects the first time, then returns the number of calls
const failsOnce = (state) => () =>
  pipe(
    state,
    tap((state) => (state.calls += 1)),
    get("calls"),
    when(eq(1), () => reject(new Error("first"))),
  );

test("loadConfig reads its value once, and tries again after an error", () =>
  pipe(
    { calls: 0 },
    all({ default: failsOnce }),
    loadConfig,
    (read) => tryCatch(read, get("message")),
    (read) => pipe([1, 2, 3], map.series(read)),
    expect(["first", 2, 2]),
  ));
