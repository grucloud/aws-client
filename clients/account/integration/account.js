import assert from "node:assert/strict";
import test from "node:test";
import { pipe, get } from "riocuru";
import { account, ListRegions } from "@grucloud/aws-client-account";
import { emulator } from "../../../test/emulator.js";

const send = emulator(account);

test("Account lists the regions", () =>
  pipe(ListRegions, send, get("Regions.length"), assert.ok));
