import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  docdbElastic,
  ListClusterSnapshots,
} from "@grucloud/aws-client-docdb-elastic";
import { emulator } from "../../../test/emulator.js";

const send = emulator(docdbElastic);

test("DocDB Elastic ListClusterSnapshots returns a list", () =>
  pipe(ListClusterSnapshots, send, get("snapshots"), Array.isArray, assert.ok));
