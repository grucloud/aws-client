import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { mediastore, ListContainers } from "@grucloud/aws-client-mediastore";
import { emulator } from "../../../test/emulator.js";

const send = emulator(mediastore);

test("MediaStore ListContainers returns a list", () =>
  pipe(ListContainers, send, get("Containers"), Array.isArray, assert.ok));
