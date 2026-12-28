import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  autoScalingPlans,
  DescribeScalingPlans,
} from "@grucloud/aws-client-auto-scaling-plans";
import { emulator } from "../../../test/emulator.js";

const send = emulator(autoScalingPlans);

test("Auto Scaling Plans DescribeScalingPlans returns a list", () =>
  pipe(
    DescribeScalingPlans,
    send,
    get("ScalingPlans"),
    Array.isArray,
    assert.ok,
  ));
