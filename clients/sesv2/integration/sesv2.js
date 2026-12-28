import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { sesv2, ListConfigurationSets } from "@grucloud/aws-client-sesv2";
import { emulator } from "../../../test/emulator.js";

const send = emulator(sesv2);

test("SESv2 ListConfigurationSets returns a list", () =>
  pipe(
    ListConfigurationSets,
    send,
    get("ConfigurationSets"),
    Array.isArray,
    assert.ok,
  ));
