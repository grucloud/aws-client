import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { s3Control, ListAccessPoints } from "@grucloud/aws-client-s3-control";
import { emulator } from "../../../test/emulator.js";

const send = emulator(s3Control);

test(
  "S3 Control lists access points",
  pipe(
    () => send(ListAccessPoints, { AccountId: "123456789012" }),
    get("AccessPointList"),
    Array.isArray,
    assert.ok,
  ),
);
