import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  applicationInsights,
  ListApplications,
} from "@grucloud/aws-client-application-insights";
import { emulator } from "../../../test/emulator.js";

const send = emulator(applicationInsights);

test("Application Insights ListApplications returns a list", () =>
  pipe(
    ListApplications,
    send,
    get("ApplicationInfoList"),
    Array.isArray,
    assert.ok,
  ));
