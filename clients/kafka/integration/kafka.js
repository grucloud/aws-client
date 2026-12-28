import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { kafka, ListClusters } from "@grucloud/aws-client-kafka";
import { emulator } from "../../../test/emulator.js";

const send = emulator(kafka);

test("Kafka ListClusters returns a list", () =>
  pipe(ListClusters, send, get("ClusterInfoList"), Array.isArray, assert.ok));
