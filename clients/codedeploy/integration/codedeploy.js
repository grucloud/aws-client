import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { codedeploy, ListApplications } from "@grucloud/aws-client-codedeploy";
import { emulator } from "../../../test/emulator.js";

const send = emulator(codedeploy);

test("CodeDeploy ListApplications returns a list", () =>
  pipe(ListApplications, send, get("applications"), Array.isArray, assert.ok));
