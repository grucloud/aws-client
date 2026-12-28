import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  emrContainers,
  ListVirtualClusters,
} from "@grucloud/aws-client-emr-containers";
import { emulator } from "../../../test/emulator.js";

const send = emulator(emrContainers);

test("EMRContainers ListVirtualClusters returns a list", () =>
  pipe(
    ListVirtualClusters,
    send,
    get("virtualClusters"),
    Array.isArray,
    assert.ok,
  ));
