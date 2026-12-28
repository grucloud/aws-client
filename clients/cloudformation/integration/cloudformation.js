import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  cloudformation,
  ListExports,
} from "@grucloud/aws-client-cloudformation";
import { emulator } from "../../../test/emulator.js";

const send = emulator(cloudformation);

test("CloudFormation ListExports returns a list", () =>
  pipe(ListExports, send, get("Exports"), Array.isArray, assert.ok));
