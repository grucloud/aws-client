import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { comprehend, ListEndpoints } from "@grucloud/aws-client-comprehend";
import { emulator } from "../../../test/emulator.js";

const send = emulator(comprehend);

test("Comprehend ListEndpoints returns a list", () =>
  pipe(
    ListEndpoints,
    send,
    get("EndpointPropertiesList"),
    Array.isArray,
    assert.ok,
  ));
