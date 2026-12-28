import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { fms, ListPolicies } from "@grucloud/aws-client-fms";
import { emulator } from "../../../test/emulator.js";

const send = emulator(fms);

test("FMS ListPolicies returns a list", () =>
  pipe(ListPolicies, send, get("PolicyList"), Array.isArray, assert.ok));
