import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { detective, ListGraphs } from "@grucloud/aws-client-detective";
import { emulator } from "../../../test/emulator.js";

const send = emulator(detective);

test("Detective ListGraphs returns a list", () =>
  pipe(ListGraphs, send, get("GraphList"), Array.isArray, assert.ok));
