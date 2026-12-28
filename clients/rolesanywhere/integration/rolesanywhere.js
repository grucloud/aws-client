import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { rolesanywhere, ListCrls } from "@grucloud/aws-client-rolesanywhere";
import { emulator } from "../../../test/emulator.js";

const send = emulator(rolesanywhere);

test("RolesAnywhere ListCrls returns a list", () =>
  pipe(ListCrls, send, get("crls"), Array.isArray, assert.ok));
