import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  auditmanager,
  ListAssessments,
} from "@grucloud/aws-client-auditmanager";
import { emulator } from "../../../test/emulator.js";

const send = emulator(auditmanager);

test("AuditManager ListAssessments returns a list", () =>
  pipe(
    ListAssessments,
    send,
    get("assessmentMetadata"),
    Array.isArray,
    assert.ok,
  ));
