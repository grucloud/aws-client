import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { shield, ListAttacks } from "@grucloud/aws-client-shield";
import { emulator } from "../../../test/emulator.js";

const send = emulator(shield);

test("Shield ListAttacks returns a list", () =>
  pipe(ListAttacks, send, get("AttackSummaries"), Array.isArray, assert.ok));
