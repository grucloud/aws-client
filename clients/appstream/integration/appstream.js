import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { appstream, DescribeStacks } from "@grucloud/aws-client-appstream";
import { emulator } from "../../../test/emulator.js";

const send = emulator(appstream);

test("AppStream DescribeStacks returns a list", () =>
  pipe(DescribeStacks, send, get("Stacks"), Array.isArray, assert.ok));
