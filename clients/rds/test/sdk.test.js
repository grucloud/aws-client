import test from "node:test";
import * as sdk from "@aws-sdk/client-rds";
import { rds } from "@grucloud/aws-client-rds";
import * as bindings from "../operations.js";
import { byName, toModel } from "../../../test/model.js";
import {
  compareErrors,
  compareOperations,
  compareRegions,
} from "../../../test/sdk.js";
import * as v3 from "@grucloud/aws-client-rds/v3";
import {
  asClient,
  compareExceptions,
  compareDefaults,
} from "../../../test/v3.js";

const model = toModel(bindings);

const options = { client: byName(bindings)(rds), sdk, name: "RDSClient" };

test("RDS sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...options, model }));

test("RDS uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "DescribeDBInstances" }));

test("RDS names every error as the AWS SDK does", () =>
  compareErrors({ ...options, model, action: "DescribeDBInstances" }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("RDS v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...v3Options, model }));

test("RDS v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("RDS v3 fills the same missing fields as the AWS SDK", () =>
  compareDefaults({ ...v3Options, model }));

test("RDS v3 names every error as the AWS SDK does", () =>
  compareErrors({ ...v3Options, model, action: "DescribeDBInstances" }));
