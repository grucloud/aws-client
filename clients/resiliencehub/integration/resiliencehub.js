import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { resiliencehub, ListApps } from "@grucloud/aws-client-resiliencehub";
import { emulator } from "../../../test/emulator.js";

const send = emulator(resiliencehub);

test("Resilience Hub ListApps returns a list", () =>
  pipe(ListApps, send, get("appSummaries"), Array.isArray, assert.ok));
