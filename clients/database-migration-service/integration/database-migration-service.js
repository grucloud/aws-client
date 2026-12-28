import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  databaseMigrationService,
  DescribeAccountAttributes,
} from "@grucloud/aws-client-database-migration-service";
import { emulator } from "../../../test/emulator.js";

const send = emulator(databaseMigrationService);

test("Database Migration Service DescribeAccountAttributes returns a list", () =>
  pipe(
    DescribeAccountAttributes,
    send,
    get("AccountQuotas"),
    Array.isArray,
    assert.ok,
  ));
