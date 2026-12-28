import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { amplify, ListApps } from "@grucloud/aws-client-amplify";
import { emulator } from "../../../test/emulator.js";

const send = emulator(amplify);

test("Amplify ListApps returns a list", () =>
  pipe(ListApps, send, get("apps"), Array.isArray, assert.ok));
