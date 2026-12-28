import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  configService,
  DescribeConfigurationRecorders,
} from "@grucloud/aws-client-config-service";
import { emulator } from "../../../test/emulator.js";

const send = emulator(configService);

test("ConfigService DescribeConfigurationRecorders returns a list", () =>
  pipe(
    DescribeConfigurationRecorders,
    send,
    get("ConfigurationRecorders"),
    Array.isArray,
    assert.ok,
  ));
