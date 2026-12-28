import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { codebuild, ListProjects } from "@grucloud/aws-client-codebuild";
import { emulator } from "../../../test/emulator.js";

const send = emulator(codebuild);

test("CodeBuild ListProjects returns a list", () =>
  pipe(ListProjects, send, get("projects"), Array.isArray, assert.ok));
