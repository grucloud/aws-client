import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  appintegrations,
  ListApplications,
} from "@grucloud/aws-client-appintegrations";
import { emulator } from "../../../test/emulator.js";

const send = emulator(appintegrations);

test("AppIntegrations ListApplications returns a list", () =>
  pipe(ListApplications, send, get("Applications"), Array.isArray, assert.ok));
