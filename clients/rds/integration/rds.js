import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { eq, get, pipe, tap } from "riocuru";
import {
  CreateDBParameterGroup,
  DeleteDBParameterGroup,
  DescribeDBInstances,
  DescribeDBParameterGroups,
  rds,
} from "@grucloud/aws-client-rds";
import { emulator } from "../../../test/emulator.js";

const send = emulator(rds);

const DBParameterGroupName = `client-${randomUUID()}`;

test("RDS creates and reads a parameter group", (testContext) =>
  pipe(
    CreateDBParameterGroup,
    tap(() =>
      testContext.after(() =>
        send(DeleteDBParameterGroup, { DBParameterGroupName }),
      ),
    ),
    (action) =>
      send(action, {
        DBParameterGroupName,
        DBParameterGroupFamily: "postgres17",
        Description: "test",
      }),
    () => send(DescribeDBParameterGroups, { DBParameterGroupName }),
    eq(get("DBParameterGroups[0].DBParameterGroupName"), DBParameterGroupName),
    assert.ok,
  ));

test("RDS gives the name of an error", () =>
  assert.rejects(
    send(DescribeDBInstances, { DBInstanceIdentifier: "missing" }),
    {
      name: "DBInstanceNotFoundFault",
    },
  ));
