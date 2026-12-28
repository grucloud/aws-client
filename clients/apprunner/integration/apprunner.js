import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { apprunner, ListServices } from "@grucloud/aws-client-apprunner";
import { emulator } from "../../../test/emulator.js";

const send = emulator(apprunner);

test("AppRunner ListServices returns a list", () =>
  pipe(
    ListServices,
    send,
    get("ServiceSummaryList"),
    Array.isArray,
    assert.ok,
  ));
