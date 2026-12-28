import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  inspector2,
  ListAccountPermissions,
} from "@grucloud/aws-client-inspector2";
import { emulator } from "../../../test/emulator.js";

const send = emulator(inspector2);

test("Inspector2 ListAccountPermissions returns a list", () =>
  pipe(
    ListAccountPermissions,
    send,
    get("permissions"),
    Array.isArray,
    assert.ok,
  ));
