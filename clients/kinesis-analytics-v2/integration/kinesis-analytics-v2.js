import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  kinesisAnalyticsV2,
  ListApplications,
} from "@grucloud/aws-client-kinesis-analytics-v2";
import { emulator } from "../../../test/emulator.js";

const send = emulator(kinesisAnalyticsV2);

test("KinesisAnalyticsV2 ListApplications returns a list", () =>
  pipe(
    ListApplications,
    send,
    get("ApplicationSummaries"),
    Array.isArray,
    assert.ok,
  ));
