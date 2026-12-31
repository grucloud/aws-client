import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { eq, get, pipe, tap } from "riocuru";
import {
  cloudwatchLogs,
  CreateLogGroup,
  CreateLogStream,
  DeleteLogGroup,
  DescribeLogGroups,
  GetLogEvents,
  PutLogEvents,
} from "@grucloud/aws-client-cloudwatch-logs";
import { emulator } from "../../../test/emulator.js";

const send = emulator(cloudwatchLogs);

const logGroupName = `client-${randomUUID()}`;

const stream = { logGroupName, logStreamName: "stream" };

const putEvents = () =>
  send(PutLogEvents, {
    ...stream,
    logEvents: [{ timestamp: Date.now(), message: "text é" }],
  });

test("CloudWatch Logs creates a group, and reads its events", (testContext) =>
  pipe(
    CreateLogGroup,
    (action) => send(action, { logGroupName }),
    tap(() => testContext.after(() => send(DeleteLogGroup, { logGroupName }))),
    () => send(DescribeLogGroups, { logGroupNamePrefix: logGroupName }),
    eq(get("logGroups.0.logGroupName"), logGroupName),
    assert.ok,
    () => send(CreateLogStream, stream),
    putEvents,
    () => send(GetLogEvents, { ...stream, startFromHead: true }),
    eq(get("events.0.message"), "text é"),
    assert.ok,
  ));

test("CloudWatch Logs gives the name of an error", () =>
  assert.rejects(send(DeleteLogGroup, { logGroupName: "missing" }), {
    name: "ResourceNotFoundException",
  }));
