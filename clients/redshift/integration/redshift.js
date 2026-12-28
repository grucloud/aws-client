import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { redshift, ListRecommendations } from "@grucloud/aws-client-redshift";
import { emulator } from "../../../test/emulator.js";

const send = emulator(redshift);

test("Redshift ListRecommendations returns a list", () =>
  pipe(
    ListRecommendations,
    send,
    get("Recommendations"),
    Array.isArray,
    assert.ok,
  ));
