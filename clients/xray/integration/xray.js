import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { xray, GetGroups } from "@grucloud/aws-client-xray";
import { emulator } from "../../../test/emulator.js";

const send = emulator(xray);

test("XRay GetGroups returns a list", () =>
  pipe(GetGroups, send, get("Groups"), Array.isArray, assert.ok));
