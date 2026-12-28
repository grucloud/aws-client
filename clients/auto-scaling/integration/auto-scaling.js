import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  autoScaling,
  DescribeAccountSettings,
} from "@grucloud/aws-client-auto-scaling";
import { emulator } from "../../../test/emulator.js";

const send = emulator(autoScaling);

test("Auto Scaling DescribeAccountSettings returns a list", () =>
  pipe(
    DescribeAccountSettings,
    send,
    get("Settings"),
    Array.isArray,
    assert.ok,
  ));
