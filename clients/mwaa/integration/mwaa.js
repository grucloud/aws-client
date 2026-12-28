import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { mwaa, ListEnvironments } from "@grucloud/aws-client-mwaa";
import { emulator } from "../../../test/emulator.js";

const send = emulator(mwaa);

test("MWAA ListEnvironments returns a list", () =>
  pipe(ListEnvironments, send, get("Environments"), Array.isArray, assert.ok));
