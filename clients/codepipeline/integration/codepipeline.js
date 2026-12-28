import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { codepipeline, ListPipelines } from "@grucloud/aws-client-codepipeline";
import { emulator } from "../../../test/emulator.js";

const send = emulator(codepipeline);

test("CodePipeline ListPipelines returns a list", () =>
  pipe(ListPipelines, send, get("pipelines"), Array.isArray, assert.ok));
