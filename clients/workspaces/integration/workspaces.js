import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  workspaces,
  DescribeWorkspaces,
} from "@grucloud/aws-client-workspaces";
import { emulator } from "../../../test/emulator.js";

const send = emulator(workspaces);

test("WorkSpaces DescribeWorkspaces returns a list", () =>
  pipe(DescribeWorkspaces, send, get("Workspaces"), Array.isArray, assert.ok));
