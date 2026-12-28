import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  eventbridge,
  ListApiDestinations,
} from "@grucloud/aws-client-eventbridge";
import { emulator } from "../../../test/emulator.js";

const send = emulator(eventbridge);

test("EventBridge ListApiDestinations returns a list", () =>
  pipe(
    ListApiDestinations,
    send,
    get("ApiDestinations"),
    Array.isArray,
    assert.ok,
  ));
