import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { rbin, ListRules } from "@grucloud/aws-client-rbin";
import { emulator } from "../../../test/emulator.js";

const send = emulator(rbin);

test("rbin ListRules returns a list", () =>
  pipe(
    () => send(ListRules, { ResourceType: "EBS_SNAPSHOT" }),
    get("Rules"),
    Array.isArray,
    assert.ok,
  ));
