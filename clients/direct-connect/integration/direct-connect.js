import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  directConnect,
  DescribeConnections,
} from "@grucloud/aws-client-direct-connect";
import { emulator } from "../../../test/emulator.js";

const send = emulator(directConnect);

test("DirectConnect DescribeConnections returns a list", () =>
  pipe(
    DescribeConnections,
    send,
    get("connections"),
    Array.isArray,
    assert.ok,
  ));
