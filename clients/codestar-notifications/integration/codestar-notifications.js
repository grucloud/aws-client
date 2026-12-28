import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  codestarNotifications,
  ListEventTypes,
} from "@grucloud/aws-client-codestar-notifications";
import { emulator } from "../../../test/emulator.js";

const send = emulator(codestarNotifications);

test("codestar notifications ListEventTypes returns a list", () =>
  pipe(ListEventTypes, send, get("EventTypes"), Array.isArray, assert.ok));
