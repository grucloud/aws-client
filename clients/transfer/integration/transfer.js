import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { transfer, ListServers } from "@grucloud/aws-client-transfer";
import { emulator } from "../../../test/emulator.js";

const send = emulator(transfer);

test("Transfer ListServers returns a list", () =>
  pipe(ListServers, send, get("Servers"), Array.isArray, assert.ok));
