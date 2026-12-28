import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { scheduler, ListScheduleGroups } from "@grucloud/aws-client-scheduler";
import { emulator } from "../../../test/emulator.js";

const send = emulator(scheduler);

test("Scheduler ListScheduleGroups returns a list", () =>
  pipe(
    ListScheduleGroups,
    send,
    get("ScheduleGroups"),
    Array.isArray,
    assert.ok,
  ));
