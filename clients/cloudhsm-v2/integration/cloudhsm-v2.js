import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { cloudhsmV2, DescribeClusters } from "@grucloud/aws-client-cloudhsm-v2";
import { emulator } from "../../../test/emulator.js";

const send = emulator(cloudhsmV2);

test("CloudHSMV2 DescribeClusters returns a list", () =>
  pipe(DescribeClusters, send, get("Clusters"), Array.isArray, assert.ok));
