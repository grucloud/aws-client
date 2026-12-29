import assert from "node:assert/strict";
import test from "node:test";
import {
  apigatewaymanagementapi,
  GetConnection,
} from "@grucloud/aws-client-apigatewaymanagementapi";
import { emulator } from "../../../test/emulator.js";

const send = emulator(apigatewaymanagementapi);

test("API Gateway Management API rejects requests without a deployed WebSocket endpoint", () =>
  assert.rejects(send(GetConnection, { ConnectionId: "missing" }), {
    name: "ForbiddenException",
  }));
