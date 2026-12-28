import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  elasticache,
  ListAllowedNodeTypeModifications,
} from "@grucloud/aws-client-elasticache";
import { emulator } from "../../../test/emulator.js";

const send = emulator(elasticache);

test("ElastiCache ListAllowedNodeTypeModifications returns a list", () =>
  pipe(
    ListAllowedNodeTypeModifications,
    send,
    get("ScaleUpModifications"),
    Array.isArray,
    assert.ok,
  ));
