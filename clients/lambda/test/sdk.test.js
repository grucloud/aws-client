import test from "node:test";
import * as sdk from "@aws-sdk/client-lambda";
import { lambda } from "@grucloud/aws-client-lambda";
import * as v3 from "@grucloud/aws-client-lambda/v3";
import * as bindings from "../operations.js";
import { byName, toModel } from "../../../test/model.js";
import {
  compareEmpty,
  compareOne,
  compareOperations,
  compareRegions,
  compareSignature,
} from "../../../test/sdkRestJson.js";
import { compareErrors } from "../../../test/sdk.js";
import { asClient, compareExceptions } from "../../../test/v3.js";

const model = toModel(bindings);

const options = {
  client: byName(bindings)(lambda),
  sdk,
  name: "LambdaClient",
  model,
};

test("Lambda sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(options));

test("Lambda uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "ListFunctions" }));

test("Lambda gives the errors of the AWS SDK", () =>
  compareOne({
    ...options,
    action: "GetFunction",
    status: 429,
    reply: JSON.stringify({ Type: "User", Message: "slow" }),
    headers: {
      "x-amzn-errortype": "TooManyRequestsException",
      "retry-after": "3",
    },
  })());

test("Lambda gives an empty payload as the AWS SDK does", () =>
  compareOne({ ...options, action: "Invoke", reply: "" })());

test("Lambda signs an ARN in the path as the AWS SDK does", () =>
  compareSignature({
    Client: sdk.LambdaClient,
    service: "lambda",
    path: "/2015-03-31/tags/arn%3Aaws%3Alambda%3Ax%2Fa%20b",
    query: { tagKeys: ["b c", "a"], Qualifier: "$LATEST" },
    search: "?tagKeys=b%20c&tagKeys=a&Qualifier=%24LATEST",
  }));

test("Lambda gives the errors of the AWS SDK for every code", () =>
  compareErrors({ ...options, action: "ListFunctions", format: "json" }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("Lambda v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(v3Options));

test("Lambda v3 sends every operation without its optional fields", () =>
  compareEmpty(v3Options));

test("Lambda v3 gives an empty payload as the AWS SDK does", () =>
  compareOne({ ...v3Options, action: "Invoke", reply: "" })());

test("Lambda v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("Lambda v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({ ...v3Options, action: "ListFunctions", format: "json" }));
