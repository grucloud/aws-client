import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { kendra, ListIndices } from "@grucloud/aws-client-kendra";
import { emulator } from "../../../test/emulator.js";

const send = emulator(kendra);

test("Kendra ListIndices returns a list", () =>
  pipe(
    ListIndices,
    send,
    get("IndexConfigurationSummaryItems"),
    Array.isArray,
    assert.ok,
  ));
