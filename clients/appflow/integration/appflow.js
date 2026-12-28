import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { appflow, ListFlows } from "@grucloud/aws-client-appflow";
import { emulator } from "../../../test/emulator.js";

const send = emulator(appflow);

test("Appflow ListFlows returns a list", () =>
  pipe(ListFlows, send, get("flows"), Array.isArray, assert.ok));
