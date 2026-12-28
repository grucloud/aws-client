import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { ivs, ListChannels } from "@grucloud/aws-client-ivs";
import { emulator } from "../../../test/emulator.js";

const send = emulator(ivs);

test("Ivs ListChannels returns a list", () =>
  pipe(ListChannels, send, get("channels"), Array.isArray, assert.ok));
