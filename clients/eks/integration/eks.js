import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { eks, ListAccessPolicies } from "@grucloud/aws-client-eks";
import { emulator } from "../../../test/emulator.js";

const send = emulator(eks);

test("EKS ListAccessPolicies returns a list", () =>
  pipe(
    ListAccessPolicies,
    send,
    get("accessPolicies"),
    Array.isArray,
    assert.ok,
  ));
