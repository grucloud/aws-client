import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { osis, ListPipelineBlueprints } from "@grucloud/aws-client-osis";
import { emulator } from "../../../test/emulator.js";

const send = emulator(osis);

test("OSIS ListPipelineBlueprints returns a list", () =>
  pipe(
    ListPipelineBlueprints,
    send,
    get("Blueprints"),
    Array.isArray,
    assert.ok,
  ));
