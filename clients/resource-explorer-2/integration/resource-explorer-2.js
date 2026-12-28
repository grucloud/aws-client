import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  resourceExplorer2,
  ListIndexes,
} from "@grucloud/aws-client-resource-explorer-2";
import { emulator } from "../../../test/emulator.js";

const send = emulator(resourceExplorer2);

test("Resource Explorer 2 ListIndexes returns a list", () =>
  pipe(ListIndexes, send, get("Indexes"), Array.isArray, assert.ok));
