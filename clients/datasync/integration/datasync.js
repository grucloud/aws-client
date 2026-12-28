import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { datasync, ListTasks } from "@grucloud/aws-client-datasync";
import { emulator } from "../../../test/emulator.js";

const send = emulator(datasync);

test("DataSync ListTasks returns a list", () =>
  pipe(ListTasks, send, get("Tasks"), Array.isArray, assert.ok));
