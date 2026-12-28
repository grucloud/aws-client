import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  mediaconvert,
  ListJobTemplates,
} from "@grucloud/aws-client-mediaconvert";
import { emulator } from "../../../test/emulator.js";

const send = emulator(mediaconvert);

test("MediaConvert ListJobTemplates returns a list", () =>
  pipe(ListJobTemplates, send, get("JobTemplates"), Array.isArray, assert.ok));
