import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  route53RecoveryControlConfig,
  ListClusters,
} from "@grucloud/aws-client-route53-recovery-control-config";
import { emulator } from "../../../test/emulator.js";

const send = emulator(route53RecoveryControlConfig);

test("Route53 Recovery Control Config ListClusters returns a list", () =>
  pipe(ListClusters, send, get("Clusters"), Array.isArray, assert.ok));
