import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  route53RecoveryReadiness,
  ListCells,
} from "@grucloud/aws-client-route53-recovery-readiness";
import { emulator } from "../../../test/emulator.js";

const send = emulator(route53RecoveryReadiness);

test("Route53 Recovery Readiness ListCells returns a list", () =>
  pipe(ListCells, send, get("Cells"), Array.isArray, assert.ok));
