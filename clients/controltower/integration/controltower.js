import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { controltower, ListBaselines } from "@grucloud/aws-client-controltower";
import { emulator } from "../../../test/emulator.js";

const send = emulator(controltower);

test("ControlTower ListBaselines returns a list", () =>
  pipe(ListBaselines, send, get("baselines"), Array.isArray, assert.ok));
