import test from "node:test";
import * as sdk from "@aws-sdk/client-iam";
import { iam } from "@grucloud/aws-client-iam";
import * as bindings from "../operations.js";
import { byName, toModel } from "../../../test/model.js";
import {
  compareErrors,
  compareOperations,
  compareRegions,
} from "../../../test/sdk.js";
import * as v3 from "@grucloud/aws-client-iam/v3";
import {
  asClient,
  compareExceptions,
  compareDefaults,
} from "../../../test/v3.js";

const model = toModel(bindings);

const options = { client: byName(bindings)(iam), sdk, name: "IAMClient" };

test("IAM sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...options, model }));

test("IAM uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "ListUsers" }));

test("IAM names every error as the AWS SDK does", () =>
  compareErrors({ ...options, model, action: "ListUsers" }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("IAM v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...v3Options, model }));

test("IAM v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("IAM v3 fills the same missing fields as the AWS SDK", () =>
  compareDefaults({ ...v3Options, model }));

test("IAM v3 names every error as the AWS SDK does", () =>
  compareErrors({ ...v3Options, model, action: "ListUsers" }));
