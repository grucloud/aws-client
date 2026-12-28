import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { rum, ListAppMonitors } from "@grucloud/aws-client-rum";
import { emulator } from "../../../test/emulator.js";

const send = emulator(rum);

test("RUM ListAppMonitors returns a list", () =>
  pipe(
    ListAppMonitors,
    send,
    get("AppMonitorSummaries"),
    Array.isArray,
    assert.ok,
  ));
