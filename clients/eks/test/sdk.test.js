import test from "node:test";
import * as sdk from "@aws-sdk/client-eks";
import { eks } from "@grucloud/aws-client-eks";
import * as v3 from "@grucloud/aws-client-eks/v3";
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
  client: byName(bindings)(eks),
  sdk,
  name: "EKSClient",
  model,
};

test("EKS sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(options));

test("EKS uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "ListAccessPolicies" }));

test("EKS gives the errors of the AWS SDK for every code", () =>
  compareErrors({ ...options, action: "ListAccessPolicies", format: "json" }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("EKS v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(v3Options));

test("EKS v3 sends every operation without its optional fields", () =>
  compareEmpty(v3Options));

test("EKS v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("EKS v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...v3Options,
    action: "ListAccessPolicies",
    format: "json",
  }));
