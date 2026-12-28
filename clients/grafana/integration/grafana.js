import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import { grafana, ListWorkspaces } from "@grucloud/aws-client-grafana";
import { emulator } from "../../../test/emulator.js";

const send = emulator(grafana);

test("Grafana ListWorkspaces returns a list", () =>
  pipe(ListWorkspaces, send, get("workspaces"), Array.isArray, assert.ok));
