import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { amp, ListWorkspaces } from "@grucloud/aws-client-amp";
import { emulator } from "../../../test/emulator.js";

const send = emulator(amp);

test("Amp ListWorkspaces returns a list", () =>
  pipe(ListWorkspaces, send, get("workspaces"), Array.isArray, assert.ok));
