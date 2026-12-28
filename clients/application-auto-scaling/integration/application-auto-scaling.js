import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  applicationAutoScaling,
  DescribeScalableTargets,
} from "@grucloud/aws-client-application-auto-scaling";
import { emulator } from "../../../test/emulator.js";

const send = emulator(applicationAutoScaling);

test("ApplicationAutoScaling DescribeScalableTargets returns a list", () =>
  pipe(
    DescribeScalableTargets,
    (action) => send(action, { ServiceNamespace: "ecs" }),
    get("ScalableTargets"),
    Array.isArray,
    assert.ok,
  ));
