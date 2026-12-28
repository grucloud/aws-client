import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { synthetics, ListGroups } from "@grucloud/aws-client-synthetics";
import { emulator } from "../../../test/emulator.js";

const send = emulator(synthetics);

test("synthetics ListGroups returns a list", () =>
  pipe(ListGroups, send, get("Groups"), Array.isArray, assert.ok));
