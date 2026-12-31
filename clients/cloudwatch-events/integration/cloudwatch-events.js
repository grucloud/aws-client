import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { eq, get, pipe, tap } from "riocuru";
import {
  cloudwatchEvents,
  DeleteRule,
  DescribeRule,
  ListRules,
  PutRule,
} from "@grucloud/aws-client-cloudwatch-events";
import { emulator } from "../../../test/emulator.js";

const send = emulator(cloudwatchEvents);

const Name = `client-${randomUUID()}`;

const rule = { Name, ScheduleExpression: "rate(5 minutes)", State: "DISABLED" };

test("CloudWatch Events creates, lists and deletes a rule", (testContext) =>
  pipe(
    [PutRule, rule],
    ([action, input]) => send(action, input),
    tap(() => testContext.after(() => send(DeleteRule, { Name }))),
    () => send(ListRules, { NamePrefix: Name }),
    eq(get("Rules.0.ScheduleExpression"), rule.ScheduleExpression),
    assert.ok,
  ));

test("CloudWatch Events gives the name of an error", () =>
  assert.rejects(send(DescribeRule, { Name: "missing" }), {
    name: "ResourceNotFoundException",
  }));
