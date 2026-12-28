import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { oam, ListLinks } from "@grucloud/aws-client-oam";
import { emulator } from "../../../test/emulator.js";

const send = emulator(oam);

test("OAM ListLinks returns a list", () =>
  pipe(ListLinks, send, get("Items"), Array.isArray, assert.ok));
