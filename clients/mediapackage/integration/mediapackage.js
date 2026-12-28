import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { mediapackage, ListChannels } from "@grucloud/aws-client-mediapackage";
import { emulator } from "../../../test/emulator.js";

const send = emulator(mediapackage);

test("MediaPackage ListChannels returns a list", () =>
  pipe(ListChannels, send, get("Channels"), Array.isArray, assert.ok));
