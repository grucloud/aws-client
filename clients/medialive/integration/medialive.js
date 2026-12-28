import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { medialive, ListChannels } from "@grucloud/aws-client-medialive";
import { emulator } from "../../../test/emulator.js";

const send = emulator(medialive);

test("MediaLive ListChannels returns a list", () =>
  pipe(ListChannels, send, get("Channels"), Array.isArray, assert.ok));
