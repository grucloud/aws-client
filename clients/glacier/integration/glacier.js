import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { glacier, ListVaults } from "@grucloud/aws-client-glacier";
import { emulator } from "../../../test/emulator.js";

const send = emulator(glacier);

test("Glacier ListVaults returns a list", () =>
  pipe(
    () => send(ListVaults, { accountId: "-" }),
    get("VaultList"),
    Array.isArray,
    assert.ok,
  ));
