import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { efs, DescribeFileSystems } from "@grucloud/aws-client-efs";
import { emulator } from "../../../test/emulator.js";

const send = emulator(efs);

test("EFS DescribeFileSystems returns a list", () =>
  pipe(
    DescribeFileSystems,
    send,
    get("FileSystems"),
    Array.isArray,
    assert.ok,
  ));
