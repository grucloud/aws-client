import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { iot, ListActiveViolations } from "@grucloud/aws-client-iot";
import { emulator } from "../../../test/emulator.js";

const send = emulator(iot);

test("IoT ListActiveViolations returns a list", () =>
  pipe(
    ListActiveViolations,
    send,
    get("activeViolations"),
    Array.isArray,
    assert.ok,
  ));
