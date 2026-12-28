import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  imagebuilder,
  ListComponentBuildVersions,
} from "@grucloud/aws-client-imagebuilder";
import { emulator } from "../../../test/emulator.js";

const send = emulator(imagebuilder);

test("imagebuilder ListComponentBuildVersions returns a list", () =>
  pipe(
    ListComponentBuildVersions,
    send,
    get("componentSummaryList"),
    Array.isArray,
    assert.ok,
  ));
