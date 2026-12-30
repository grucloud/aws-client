import test from "node:test";
import * as sdk from "@aws-sdk/client-api-gateway";
import { apiGateway } from "@grucloud/aws-client-api-gateway";
import * as v3 from "@grucloud/aws-client-api-gateway/v3";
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
  client: byName(bindings)(apiGateway),
  sdk,
  name: "APIGatewayClient",
  model,
};

test("API Gateway sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(options));

test("API Gateway uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "GetRestApis" }));

test("API Gateway gives the errors of the AWS SDK", () =>
  compareOne({
    ...options,
    action: "GetRestApi",
    status: 429,
    reply: JSON.stringify({ Type: "User", Message: "slow" }),
    headers: {
      "x-amzn-errortype": "TooManyRequestsException",
      "retry-after": "3",
    },
  })());

test("API Gateway gives the errors of the AWS SDK for every code", () =>
  compareErrors({ ...options, action: "GetRestApis", format: "json" }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("API Gateway v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(v3Options));

test("API Gateway v3 sends every operation without its optional fields", () =>
  compareEmpty(v3Options));

test("API Gateway v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("API Gateway v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({ ...v3Options, action: "GetRestApis", format: "json" }));
