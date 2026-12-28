import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { backup, ListBackupJobs } from "@grucloud/aws-client-backup";
import { emulator } from "../../../test/emulator.js";

const send = emulator(backup);

test("Backup ListBackupJobs returns a list", () =>
  pipe(ListBackupJobs, send, get("BackupJobs"), Array.isArray, assert.ok));
