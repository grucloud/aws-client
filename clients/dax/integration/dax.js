import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { dax, DescribeClusters } from "@grucloud/aws-client-dax";
import { emulator } from "../../../test/emulator.js";

const send = emulator(dax);

test("DAX DescribeClusters returns a list", () =>
  pipe(DescribeClusters, send, get("Clusters"), Array.isArray, assert.ok));
