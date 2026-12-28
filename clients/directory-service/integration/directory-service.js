import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  directoryService,
  DescribeDirectories,
} from "@grucloud/aws-client-directory-service";
import { emulator } from "../../../test/emulator.js";

const send = emulator(directoryService);

test("DirectoryService DescribeDirectories returns a list", () =>
  pipe(
    DescribeDirectories,
    send,
    get("DirectoryDescriptions"),
    Array.isArray,
    assert.ok,
  ));
