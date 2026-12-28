import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  globalAccelerator,
  ListAccelerators,
} from "@grucloud/aws-client-global-accelerator";
import { emulator } from "../../../test/emulator.js";

const send = emulator(globalAccelerator);

test("GlobalAccelerator ListAccelerators returns a list", () =>
  pipe(ListAccelerators, send, get("Accelerators"), Array.isArray, assert.ok));
