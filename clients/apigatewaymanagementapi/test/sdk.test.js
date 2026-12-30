import test from "node:test";
import * as sdk from "@aws-sdk/client-apigatewaymanagementapi";
import { apigatewaymanagementapi } from "@grucloud/aws-client-apigatewaymanagementapi";
import * as v3 from "@grucloud/aws-client-apigatewaymanagementapi/v3";
import * as bindings from "../operations.js";
import { byName, toModel } from "../../../test/model.js";
import {
  compareEmpty,
  compareOperations,
  compareRegions,
} from "../../../test/sdkRestJson.js";
import { compareErrors } from "../../../test/sdk.js";
import { asClient, compareExceptions } from "../../../test/v3.js";

const model = toModel(bindings);

const options = {
  client: byName(bindings)(apigatewaymanagementapi),
  sdk,
  name: "ApiGatewayManagementApiClient",
  model,
};

test("API Gateway Management API sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(options));

test("API Gateway Management API uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "GetConnection" }));

test("API Gateway Management API gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...options,
    action: "GetConnection",
    input: { ConnectionId: "missing" },
    format: "json",
  }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("API Gateway Management API v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(v3Options));

test("API Gateway Management API v3 sends every operation without its optional fields", () =>
  compareEmpty(v3Options));

test("API Gateway Management API v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("API Gateway Management API v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...v3Options,
    action: "GetConnection",
    input: { ConnectionId: "missing" },
    format: "json",
  }));
