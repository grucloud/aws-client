import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { assign, get, pick, pipe, tap } from "riocuru";
import {
  CreateQueue,
  DeleteQueue,
  GetQueueUrl,
  ReceiveMessage,
  SendMessage,
  SendMessageBatch,
  sqs,
} from "@grucloud/aws-client-sqs";
import { emulator } from "../../../test/emulator.js";

const send = emulator(sqs);

const QueueName = `client-${randomUUID()}`;

const Entries = [
  { Id: "a", MessageBody: "one" },
  { Id: "b", MessageBody: "two é" },
];

// The MD5 of the messages are verified by the client.
test("SQS creates a queue, sends and receives messages", (testContext) =>
  pipe(
    CreateQueue,
    (action) => send(action, { QueueName }),
    pick(["QueueUrl"]),
    tap((queue) => testContext.after(() => send(DeleteQueue, queue))),
    tap((queue) => send(SendMessage, { ...queue, MessageBody: "text é" })),
    assign({
      batch: (queue) => send(SendMessageBatch, { ...queue, Entries }),
    }),
    tap(({ batch }) => assert.equal(batch.Successful.length, 2)),
    ({ QueueUrl }) =>
      send(ReceiveMessage, { QueueUrl, MaxNumberOfMessages: 10 }),
    get("Messages.length"),
    (count) => assert.ok(count > 0),
  ));

test("SQS gives the name and the code of an error", () =>
  assert.rejects(send(GetQueueUrl, { QueueName: "missing" }), {
    name: "QueueDoesNotExist",
    Code: "AWS.SimpleQueueService.NonExistentQueue",
  }));
