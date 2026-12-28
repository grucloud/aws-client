import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { schemas, ListDiscoverers } from "@grucloud/aws-client-schemas";
import { emulator } from "../../../test/emulator.js";

const send = emulator(schemas);

test("schemas ListDiscoverers returns a list", () =>
  pipe(ListDiscoverers, send, get("Discoverers"), Array.isArray, assert.ok));
