import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  cloudwatch,
  ListAlarmMuteRules,
} from "@grucloud/aws-client-cloudwatch";
import { emulator } from "../../../test/emulator.js";

const send = emulator(cloudwatch);

test("CloudWatch ListAlarmMuteRules returns a list", () =>
  pipe(
    ListAlarmMuteRules,
    send,
    get("AlarmMuteRuleSummaries"),
    Array.isArray,
    assert.ok,
  ));
