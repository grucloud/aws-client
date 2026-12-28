import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  ssmIncidents,
  ListIncidentRecords,
} from "@grucloud/aws-client-ssm-incidents";
import { emulator } from "../../../test/emulator.js";

const send = emulator(ssmIncidents);

test("SSM Incidents ListIncidentRecords returns a list", () =>
  pipe(
    ListIncidentRecords,
    send,
    get("incidentRecordSummaries"),
    Array.isArray,
    assert.ok,
  ));
