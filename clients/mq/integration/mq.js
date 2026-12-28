import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { mq, ListBrokers } from "@grucloud/aws-client-mq";
import { emulator } from "../../../test/emulator.js";

const send = emulator(mq);

test("Mq ListBrokers returns a list", () =>
  pipe(ListBrokers, send, get("BrokerSummaries"), Array.isArray, assert.ok));
