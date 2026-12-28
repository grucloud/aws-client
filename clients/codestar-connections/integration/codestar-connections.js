import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  codestarConnections,
  ListConnections,
} from "@grucloud/aws-client-codestar-connections";
import { emulator } from "../../../test/emulator.js";

const send = emulator(codestarConnections);

test("CodeStar connections ListConnections returns a list", () =>
  pipe(ListConnections, send, get("Connections"), Array.isArray, assert.ok));
