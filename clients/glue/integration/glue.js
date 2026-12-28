import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { glue, GetDatabases } from "@grucloud/aws-client-glue";
import { emulator } from "../../../test/emulator.js";

const send = emulator(glue);

test("Glue GetDatabases returns a list", () =>
  pipe(GetDatabases, send, get("DatabaseList"), Array.isArray, assert.ok));
