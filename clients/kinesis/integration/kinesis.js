import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { kinesis, ListChannels } from "@grucloud/aws-client-kinesis";
import { emulator } from "../../../test/emulator.js";

const send = emulator(kinesis);

test("Kinesis ListChannels returns a list", () =>
  pipe(ListChannels, send, get("ChannelSummaries"), Array.isArray, assert.ok));
