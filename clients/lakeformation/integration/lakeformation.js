import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  lakeformation,
  ListPermissions,
} from "@grucloud/aws-client-lakeformation";
import { emulator } from "../../../test/emulator.js";

const send = emulator(lakeformation);

test("Lake Formation ListPermissions returns a list", () =>
  pipe(
    ListPermissions,
    send,
    get("PrincipalResourcePermissions"),
    Array.isArray,
    assert.ok,
  ));
