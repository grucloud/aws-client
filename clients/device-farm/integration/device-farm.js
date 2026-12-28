import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { deviceFarm, ListDevices } from "@grucloud/aws-client-device-farm";
import { emulator } from "../../../test/emulator.js";

const send = emulator(deviceFarm);

test("DeviceFarm ListDevices returns a list", () =>
  pipe(ListDevices, send, get("devices"), Array.isArray, assert.ok));
