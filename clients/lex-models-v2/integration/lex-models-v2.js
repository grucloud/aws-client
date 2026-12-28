import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { lexModelsV2, ListBots } from "@grucloud/aws-client-lex-models-v2";
import { emulator } from "../../../test/emulator.js";

const send = emulator(lexModelsV2);

test("Lex Models V2 ListBots returns a list", () =>
  pipe(ListBots, send, get("botSummaries"), Array.isArray, assert.ok));
