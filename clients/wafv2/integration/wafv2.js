import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { wafv2, ListWebACLs } from "@grucloud/aws-client-wafv2";
import { emulator } from "../../../test/emulator.js";

const send = emulator(wafv2);

test("WAFV2 ListWebACLs returns a list", () =>
  pipe(
    ListWebACLs,
    (action) => send(action, { Scope: "REGIONAL" }),
    get("WebACLs"),
    Array.isArray,
    assert.ok,
  ));
