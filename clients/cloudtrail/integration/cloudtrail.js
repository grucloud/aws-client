import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { cloudtrail, DescribeTrails } from "@grucloud/aws-client-cloudtrail";
import { emulator } from "../../../test/emulator.js";

const send = emulator(cloudtrail);

test("CloudTrail DescribeTrails returns a list", () =>
  pipe(DescribeTrails, send, get("trailList"), Array.isArray, assert.ok));
