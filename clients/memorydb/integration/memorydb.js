import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { memorydb, DescribeClusters } from "@grucloud/aws-client-memorydb";
import { emulator } from "../../../test/emulator.js";

const send = emulator(memorydb);

test("MemoryDB DescribeClusters returns a list", () =>
  pipe(DescribeClusters, send, get("Clusters"), Array.isArray, assert.ok));
