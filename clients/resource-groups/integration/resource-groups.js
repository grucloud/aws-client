import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  resourceGroups,
  ListGroupResources,
} from "@grucloud/aws-client-resource-groups";
import { emulator } from "../../../test/emulator.js";

const send = emulator(resourceGroups);

test("Resource Groups ListGroupResources returns a list", () =>
  pipe(ListGroupResources, send, get("Resources"), Array.isArray, assert.ok));
