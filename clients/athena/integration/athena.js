import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { athena, ListWorkGroups } from "@grucloud/aws-client-athena";
import { emulator } from "../../../test/emulator.js";

const send = emulator(athena);

test("Athena ListWorkGroups returns a list", () =>
  pipe(ListWorkGroups, send, get("WorkGroups"), Array.isArray, assert.ok));
