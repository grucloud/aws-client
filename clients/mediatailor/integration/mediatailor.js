import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { mediatailor, ListChannels } from "@grucloud/aws-client-mediatailor";
import { emulator } from "../../../test/emulator.js";

const send = emulator(mediatailor);

test("MediaTailor ListChannels returns a list", () =>
  pipe(ListChannels, send, get("Items"), Array.isArray, assert.ok));
