import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  ivschat,
  ListLoggingConfigurations,
} from "@grucloud/aws-client-ivschat";
import { emulator } from "../../../test/emulator.js";

const send = emulator(ivschat);

test("ivschat ListLoggingConfigurations returns a list", () =>
  pipe(
    ListLoggingConfigurations,
    send,
    get("loggingConfigurations"),
    Array.isArray,
    assert.ok,
  ));
