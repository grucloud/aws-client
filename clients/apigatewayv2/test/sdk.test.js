import test from "node:test";
import * as sdk from "@aws-sdk/client-apigatewayv2";
import { apigatewayv2 } from "@grucloud/aws-client-apigatewayv2";
import * as v3 from "@grucloud/aws-client-apigatewayv2/v3";
import * as bindings from "../operations.js";
import { byName, toModel } from "../../../test/model.js";
import {
  compareEmpty,
  compareOne,
  compareOperations,
  compareRegions,
} from "../../../test/sdkRestJson.js";
import { compareErrors } from "../../../test/sdk.js";
import { asClient, compareExceptions } from "../../../test/v3.js";

const model = toModel(bindings);

const options = {
  client: byName(bindings)(apigatewayv2),
  sdk,
  name: "ApiGatewayV2Client",
  model,
};

test("API Gateway V2 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(options));

test("API Gateway V2 uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "GetApis" }));

test("API Gateway V2 gives the errors of the AWS SDK", () =>
  compareOne({
    ...options,
    action: "GetApi",
    status: 429,
    reply: JSON.stringify({ Type: "User", Message: "slow" }),
    headers: {
      "x-amzn-errortype": "TooManyRequestsException",
      "retry-after": "3",
    },
  })());

test("API Gateway V2 gives the errors of the AWS SDK for every code", () =>
  compareErrors({ ...options, action: "GetApis", format: "json" }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("API Gateway V2 v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(v3Options));

test("API Gateway V2 v3 sends every operation without its optional fields", () =>
  compareEmpty(v3Options));

test("API Gateway V2 v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("API Gateway V2 v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({ ...v3Options, action: "GetApis", format: "json" }));
