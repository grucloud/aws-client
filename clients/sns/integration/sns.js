import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { pipe, tap, get, some, eq } from "riocuru";
import {
  sns,
  CreateTopic,
  DeleteTopic,
  ListTopics,
} from "@grucloud/aws-client-sns";
import { emulator } from "../../../test/emulator.js";

const send = emulator(sns);
const topic = "client-" + randomUUID();

test("SNS creates, lists and deletes a topic", (testContext) =>
  pipe(
    topic,
    (Name) => send(CreateTopic, { Name }),
    get("TopicArn"),
    tap(assert.ok),
    tap((TopicArn) => testContext.after(() => send(DeleteTopic, { TopicArn }))),
    (TopicArn) =>
      pipe(
        ListTopics,
        send,
        get("Topics"),
        some(eq(get("TopicArn"), TopicArn)),
        assert.ok,
      ),
  ));
