import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { kinesisVideo, ListStreams } from "@grucloud/aws-client-kinesis-video";
import { emulator } from "../../../test/emulator.js";

const send = emulator(kinesisVideo);

test("Kinesis Video ListStreams returns a list", () =>
  pipe(ListStreams, send, get("StreamInfoList"), Array.isArray, assert.ok));
