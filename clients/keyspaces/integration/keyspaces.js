import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { keyspaces, ListKeyspaces } from "@grucloud/aws-client-keyspaces";
import { emulator } from "../../../test/emulator.js";

const send = emulator(keyspaces);

test("Keyspaces ListKeyspaces returns a list", () =>
  pipe(ListKeyspaces, send, get("keyspaces"), Array.isArray, assert.ok));
