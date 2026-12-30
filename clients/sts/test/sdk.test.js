import test from "node:test";
import * as sdk from "@aws-sdk/client-sts";
import { sts } from "@grucloud/aws-client-sts";
import * as bindings from "../operations.js";
import { byName, toModel } from "../../../test/model.js";
import {
  compareErrors,
  compareOperations,
  compareRegions,
} from "../../../test/sdk.js";
import * as v3 from "@grucloud/aws-client-sts/v3";
import {
  asClient,
  compareExceptions,
  compareDefaults,
} from "../../../test/v3.js";

const model = toModel(bindings);

const options = { client: byName(bindings)(sts), sdk, name: "STSClient" };

test("STS sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...options, model }));

test("STS uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "GetCallerIdentity" }));

test("STS names every error as the AWS SDK does", () =>
  compareErrors({ ...options, model, action: "GetCallerIdentity" }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("STS v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...v3Options, model }));

test("STS v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("STS v3 fills the same missing fields as the AWS SDK", () =>
  compareDefaults({ ...v3Options, model }));

test("STS v3 names every error as the AWS SDK does", () =>
  compareErrors({ ...v3Options, model, action: "GetCallerIdentity" }));
