import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { firehose, ListDeliveryStreams } from "@grucloud/aws-client-firehose";
import { emulator } from "../../../test/emulator.js";

const send = emulator(firehose);

test("Firehose ListDeliveryStreams returns a list", () =>
  pipe(
    ListDeliveryStreams,
    send,
    get("DeliveryStreamNames"),
    Array.isArray,
    assert.ok,
  ));
