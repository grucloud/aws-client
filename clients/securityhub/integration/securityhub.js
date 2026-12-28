import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  securityhub,
  ListAggregatorsV2,
} from "@grucloud/aws-client-securityhub";
import { emulator } from "../../../test/emulator.js";

const send = emulator(securityhub);

test("SecurityHub ListAggregatorsV2 returns a list", () =>
  pipe(
    ListAggregatorsV2,
    send,
    get("AggregatorsV2"),
    Array.isArray,
    assert.ok,
  ));
