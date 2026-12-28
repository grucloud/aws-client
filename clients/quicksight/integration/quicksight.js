import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  quicksight,
  ListApprovalPolicies,
} from "@grucloud/aws-client-quicksight";
import { emulator } from "../../../test/emulator.js";

const send = emulator(quicksight);

test("QuickSight ListApprovalPolicies returns a list", () =>
  pipe(ListApprovalPolicies, send, get("Policies"), Array.isArray, assert.ok));
