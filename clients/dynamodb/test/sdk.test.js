import test from "node:test";
import * as sdk from "@aws-sdk/client-dynamodb";
import { dynamodb } from "@grucloud/aws-client-dynamodb";
import * as v3 from "@grucloud/aws-client-dynamodb/v3";
import * as bindings from "../operations.js";
import { byName, toModel } from "../../../test/model.js";
import {
  compareErrors,
  compareOperations,
  compareRegions,
} from "../../../test/sdk.js";
import {
  asClient,
  compareDefaults,
  compareExceptions,
} from "../../../test/v3.js";

const model = toModel(bindings);

const options = {
  client: byName(bindings)(dynamodb),
  sdk,
  name: "DynamoDBClient",
};

test("DynamoDB sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...options, model }));

test("DynamoDB uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "ListTables", isJson: true }));

test("DynamoDB searches at the endpoints of the AWS SDK", () =>
  compareRegions({ ...options, action: "SearchVectors", isJson: true }));

test("DynamoDB gives the errors of the AWS SDK for every code", () =>
  compareErrors({ ...options, model, action: "ListTables", format: "json" }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("DynamoDB v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...v3Options, model }));

test("DynamoDB v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("DynamoDB v3 fills the same missing fields as the AWS SDK", () =>
  compareDefaults({ ...v3Options, model }));

test("DynamoDB v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({ ...v3Options, model, action: "ListTables", format: "json" }));
