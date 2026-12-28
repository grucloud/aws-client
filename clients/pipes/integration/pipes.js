import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { pipes, ListPipes } from "@grucloud/aws-client-pipes";
import { emulator } from "../../../test/emulator.js";

const send = emulator(pipes);

test("Pipes ListPipes returns a list", () =>
  pipe(ListPipes, send, get("Pipes"), Array.isArray, assert.ok));
