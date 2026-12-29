import assert from "node:assert/strict";
import test from "node:test";
import { rdsData, ExecuteStatement } from "@grucloud/aws-client-rds-data";
import { emulator } from "../../../test/emulator.js";

const send = emulator(rdsData);

test("RDS Data API rejects a query when the HTTP endpoint is disabled", () =>
  assert.rejects(
    send(ExecuteStatement, {
      resourceArn: "arn:aws:rds:us-east-1:000000000000:cluster:missing",
      secretArn:
        "arn:aws:secretsmanager:us-east-1:000000000000:secret:missing-abcdef",
      sql: "SELECT 1",
    }),
    { name: "HttpEndpointNotEnabledException" },
  ));
