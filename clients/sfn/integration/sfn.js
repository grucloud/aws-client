import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { eq, get, pipe, tap } from "riocuru";
import {
  CreateStateMachine,
  DeleteStateMachine,
  DescribeStateMachine,
  sfn,
} from "@grucloud/aws-client-sfn";
import { emulator } from "../../../test/emulator.js";

const send = emulator(sfn);

const name = `client-${randomUUID()}`;

const definition = JSON.stringify({
  StartAt: "Pass",
  States: { Pass: { Type: "Pass", End: true } },
});

const roleArn = "arn:aws:iam::123456789012:role/state-machine";

test("Step Functions creates and describes a state machine", (testContext) =>
  pipe(
    CreateStateMachine,
    (action) => send(action, { name, definition, roleArn }),
    get("stateMachineArn"),
    tap((stateMachineArn) =>
      testContext.after(() => send(DeleteStateMachine, { stateMachineArn })),
    ),
    (stateMachineArn) => send(DescribeStateMachine, { stateMachineArn }),
    eq(get("definition"), definition),
    assert.ok,
  ));

test("Step Functions gives the name of an error", () =>
  assert.rejects(
    send(DescribeStateMachine, {
      stateMachineArn:
        "arn:aws:states:us-east-1:123456789012:stateMachine:missing",
    }),
    { name: "StateMachineDoesNotExist" },
  ));
