import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { lightsail, GetInstances } from "@grucloud/aws-client-lightsail";
import { emulator } from "../../../test/emulator.js";

const send = emulator(lightsail);

test("Lightsail GetInstances returns a list", () =>
  pipe(GetInstances, send, get("instances"), Array.isArray, assert.ok));
