import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  workspacesWeb,
  ListBrowserSettings,
} from "@grucloud/aws-client-workspaces-web";
import { emulator } from "../../../test/emulator.js";

const send = emulator(workspacesWeb);

test("WorkSpaces Web ListBrowserSettings returns a list", () =>
  pipe(
    ListBrowserSettings,
    send,
    get("browserSettings"),
    Array.isArray,
    assert.ok,
  ));
