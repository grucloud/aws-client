import assert from "node:assert/strict";
import test from "node:test";
import { pipe, tap, get, eq } from "riocuru";
import {
  ec2,
  CreateVpc,
  DeleteVpc,
  DescribeVpcs,
} from "@grucloud/aws-client-ec2";
import { emulator } from "../../../test/emulator.js";

const send = emulator(ec2);
const CidrBlock = "10.42.0.0/16";

test("EC2 creates, describes and deletes a VPC", (testContext) =>
  pipe(
    CreateVpc,
    (action) => send(action, { CidrBlock }),
    get("Vpc.VpcId"),
    tap(assert.ok),
    tap((VpcId) => testContext.after(() => send(DeleteVpc, { VpcId }))),
    (VpcId) => send(DescribeVpcs, { VpcIds: [VpcId] }),
    get("Vpcs.0.CidrBlock"),
    eq(CidrBlock),
    assert.ok,
  ));
