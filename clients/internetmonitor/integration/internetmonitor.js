import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  internetmonitor,
  ListInternetEvents,
} from "@grucloud/aws-client-internetmonitor";
import { emulator } from "../../../test/emulator.js";

const send = emulator(internetmonitor);

test("InternetMonitor ListInternetEvents returns a list", () =>
  pipe(
    ListInternetEvents,
    send,
    get("InternetEvents"),
    Array.isArray,
    assert.ok,
  ));
