import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { databrew, ListDatasets } from "@grucloud/aws-client-databrew";
import { emulator } from "../../../test/emulator.js";

const send = emulator(databrew);

test("DataBrew ListDatasets returns a list", () =>
  pipe(ListDatasets, send, get("Datasets"), Array.isArray, assert.ok));
