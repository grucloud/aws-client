import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { appconfig, ListApplications } from "@grucloud/aws-client-appconfig";
import { emulator } from "../../../test/emulator.js";

const send = emulator(appconfig);

test("AppConfig ListApplications returns a list", () =>
  pipe(ListApplications, send, get("Items"), Array.isArray, assert.ok));
