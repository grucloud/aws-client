import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  guardduty,
  ListCustomDetectionRuleAssociations,
} from "@grucloud/aws-client-guardduty";
import { emulator } from "../../../test/emulator.js";

const send = emulator(guardduty);

test("GuardDuty ListCustomDetectionRuleAssociations returns a list", () =>
  pipe(
    ListCustomDetectionRuleAssociations,
    send,
    get("RuleAssociations"),
    Array.isArray,
    assert.ok,
  ));
