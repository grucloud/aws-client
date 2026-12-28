import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { ecr, DescribeRepositories } from "@grucloud/aws-client-ecr";
import { emulator } from "../../../test/emulator.js";

const send = emulator(ecr);

test("ECR DescribeRepositories returns a list", () =>
  pipe(
    DescribeRepositories,
    send,
    get("repositories"),
    Array.isArray,
    assert.ok,
  ));
