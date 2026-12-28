import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { mediaconnect, ListFlows } from "@grucloud/aws-client-mediaconnect";
import { emulator } from "../../../test/emulator.js";

const send = emulator(mediaconnect);

test("MediaConnect ListFlows returns a list", () =>
  pipe(ListFlows, send, get("Flows"), Array.isArray, assert.ok));
