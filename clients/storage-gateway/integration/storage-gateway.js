import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  storageGateway,
  ListAutomaticTapeCreationPolicies,
} from "@grucloud/aws-client-storage-gateway";
import { emulator } from "../../../test/emulator.js";

const send = emulator(storageGateway);

test("Storage Gateway ListAutomaticTapeCreationPolicies returns a list", () =>
  pipe(
    ListAutomaticTapeCreationPolicies,
    send,
    get("AutomaticTapeCreationPolicyInfos"),
    Array.isArray,
    assert.ok,
  ));
