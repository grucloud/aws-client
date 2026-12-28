import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { fsx, DescribeFileSystems } from "@grucloud/aws-client-fsx";
import { emulator } from "../../../test/emulator.js";

const send = emulator(fsx);

test("FSx DescribeFileSystems returns a list", () =>
  pipe(
    DescribeFileSystems,
    send,
    get("FileSystems"),
    Array.isArray,
    assert.ok,
  ));
