import "../../../test/fakeAwsEnv.js";
import { describe, test } from "node:test";
import { all, forEach, get, map, pick, pipe, values } from "riocuru";
import * as sdk from "@aws-sdk/client-api-gateway";
import * as v3 from "@grucloud/aws-client-api-gateway/v3";
import { bodyText, compareClients } from "../../../test/compareClients.js";
import { expect } from "../../../test/mock.js";

// What is specific to API Gateway, compared with the AWS SDK

const compare = compareClients({
  v3,
  sdk,
  name: "APIGatewayClient",
  describeRequest: all({
    method: get("method"),
    path: get("path"),
    query: get("query"),
    headers: pipe(get("headers"), pick(["accept", "content-type"])),
    body: bodyText,
  }),
});

const api = { restApiId: "api" };

const stage = { ...api, stageName: "prod" };

const REQUESTS = {
  "no optional field": { action: "GetRestApis", input: {} },
  "the parameters of an export": {
    action: "GetExport",
    input: {
      ...stage,
      exportType: "oas30",
      accepts: "application/yaml",
      parameters: { extensions: "apigateway", "a b": "é&" },
    },
  },
  "no parameters": { action: "GetSdk", input: { ...stage, sdkType: "java" } },
  "empty parameters": {
    action: "GetSdk",
    input: { ...stage, sdkType: "java", parameters: {} },
  },
  "parameters besides the ones of the path": {
    action: "ImportRestApi",
    input: {
      failOnWarnings: true,
      parameters: { ignore: "documentation" },
      body: Buffer.from('{"openapi":"3.0.1"}'),
    },
  },
  "a parameter which is also a field": {
    action: "PutRestApi",
    input: {
      ...api,
      mode: "merge",
      parameters: { mode: "overwrite", basepath: "ignore" },
      body: Buffer.from("{}"),
    },
  },
  "the operations of an update": {
    action: "UpdateRestApi",
    input: {
      ...api,
      patchOperations: [{ op: "replace", path: "/name", value: "é" }],
    },
  },
};

describe("API Gateway sends the request of the AWS SDK, with", () =>
  pipe(
    REQUESTS,
    Object.entries,
    forEach(([name, request]) => test(name, () => compare(request))),
  ));

test("API Gateway asks for JSON, unless the input has another type", () =>
  pipe(
    REQUESTS,
    pick(["no optional field", "the parameters of an export"]),
    values,
    map(pipe(compare, get("requests.0.headers.accept"))),
    expect(["application/json", "application/yaml"]),
  ));
