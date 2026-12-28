import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { batch, ListConsumableResources } from "@grucloud/aws-client-batch";
import { emulator } from "../../../test/emulator.js";

const send = emulator(batch);

test("Batch ListConsumableResources returns a list", () =>
  pipe(
    ListConsumableResources,
    send,
    get("consumableResources"),
    Array.isArray,
    assert.ok,
  ));
