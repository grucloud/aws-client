import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { ram, ListPermissionAssociations } from "@grucloud/aws-client-ram";
import { emulator } from "../../../test/emulator.js";

const send = emulator(ram);

test("RAM ListPermissionAssociations returns a list", () =>
  pipe(
    ListPermissionAssociations,
    send,
    get("permissions"),
    Array.isArray,
    assert.ok,
  ));
