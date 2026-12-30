import test from "node:test";
import * as sdk from "@aws-sdk/client-rds-data";
import { rdsData } from "@grucloud/aws-client-rds-data";
import * as v3 from "@grucloud/aws-client-rds-data/v3";
import * as bindings from "../operations.js";
import { byName, toModel } from "../../../test/model.js";
import {
  jsonOf,
  sampleOf,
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

// Recursive arrays end in an empty structure instead of a DynamoDB attribute.
const options = {
  client: byName(bindings)(rdsData),
  sdk,
  name: "RDSDataClient",
  encode: jsonOf({}),
  sampleInput: sampleOf({}),
};

test("RDS Data API sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...options, model }));

test("RDS Data API uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "BeginTransaction", isJson: true }));

test("RDS Data API gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...options,
    model,
    action: "BeginTransaction",
    format: "json",
  }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("RDS Data API v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...v3Options, model }));

test("RDS Data API v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("RDS Data API v3 fills the same missing fields as the AWS SDK", () =>
  compareDefaults({ ...v3Options, model }));

test("RDS Data API v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...v3Options,
    model,
    action: "BeginTransaction",
    format: "json",
  }));
