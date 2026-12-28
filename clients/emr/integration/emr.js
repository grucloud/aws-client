import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { emr, ListClusters } from "@grucloud/aws-client-emr";
import { emulator } from "../../../test/emulator.js";

const send = emulator(emr);

test("EMR ListClusters returns a list", () =>
  pipe(ListClusters, send, get("Clusters"), Array.isArray, assert.ok));
