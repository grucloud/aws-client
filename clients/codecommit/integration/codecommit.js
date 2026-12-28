import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { codecommit, ListRepositories } from "@grucloud/aws-client-codecommit";
import { emulator } from "../../../test/emulator.js";

const send = emulator(codecommit);

test("CodeCommit ListRepositories returns a list", () =>
  pipe(ListRepositories, send, get("repositories"), Array.isArray, assert.ok));
