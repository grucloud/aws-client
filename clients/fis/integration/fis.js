import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { fis, ListActions } from "@grucloud/aws-client-fis";
import { emulator } from "../../../test/emulator.js";

const send = emulator(fis);

test("fis ListActions returns a list", () =>
  pipe(ListActions, send, get("actions"), Array.isArray, assert.ok));
