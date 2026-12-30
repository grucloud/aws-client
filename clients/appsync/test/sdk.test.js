import test from "node:test";
import * as sdk from "@aws-sdk/client-appsync";
import { appsync } from "@grucloud/aws-client-appsync";
import * as v3 from "@grucloud/aws-client-appsync/v3";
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
  client: byName(bindings)(appsync),
  sdk,
  name: "AppSyncClient",
  model,
};

test("AppSync sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(options));

test("AppSync uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "ListGraphqlApis" }));

test("AppSync gives the errors of the AWS SDK for every code", () =>
  compareErrors({ ...options, action: "ListGraphqlApis", format: "json" }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("AppSync v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(v3Options));

test("AppSync v3 sends every operation without its optional fields", () =>
  compareEmpty(v3Options));

test("AppSync v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("AppSync v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({ ...v3Options, action: "ListGraphqlApis", format: "json" }));
