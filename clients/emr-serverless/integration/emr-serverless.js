import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  emrServerless,
  ListApplications,
} from "@grucloud/aws-client-emr-serverless";
import { emulator } from "../../../test/emulator.js";

const send = emulator(emrServerless);

test("EMR Serverless ListApplications returns a list", () =>
  pipe(ListApplications, send, get("applications"), Array.isArray, assert.ok));
