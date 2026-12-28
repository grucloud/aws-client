import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  neptune,
  DescribeDBClusterEndpoints,
} from "@grucloud/aws-client-neptune";
import { emulator } from "../../../test/emulator.js";

const send = emulator(neptune);

test("Neptune DescribeDBClusterEndpoints returns a list", () =>
  pipe(
    DescribeDBClusterEndpoints,
    send,
    get("DBClusterEndpoints"),
    Array.isArray,
    assert.ok,
  ));
