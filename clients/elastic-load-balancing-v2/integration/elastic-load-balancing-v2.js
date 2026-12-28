import assert from "node:assert/strict";
import test from "node:test";
import { eq, get, pipe, tap } from "riocuru";
import {
  CreateTargetGroup,
  DeleteTargetGroup,
  DescribeTargetGroups,
  elasticLoadBalancingV2,
} from "@grucloud/aws-client-elastic-load-balancing-v2";
import { emulator } from "../../../test/emulator.js";

const send = emulator(elasticLoadBalancingV2);

// At most 32 characters
const Name = "client-" + Date.now();

test("Elastic Load Balancing V2 creates and reads a target group", (testContext) =>
  pipe(
    CreateTargetGroup,
    (action) => send(action, { Name, TargetType: "lambda" }),
    get("TargetGroups[0].TargetGroupArn"),
    tap((TargetGroupArn) =>
      testContext.after(() => send(DeleteTargetGroup, { TargetGroupArn })),
    ),
    (arn) => send(DescribeTargetGroups, { TargetGroupArns: [arn] }),
    eq(get("TargetGroups[0].TargetGroupName"), Name),
    assert.ok,
  ));

test("Elastic Load Balancing V2 gives the name of an error", () =>
  assert.rejects(send(DescribeTargetGroups, { Names: ["missing"] }), {
    name: "TargetGroupNotFoundException",
  }));
