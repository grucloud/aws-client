import test from "node:test";
import * as sdk from "@aws-sdk/client-rbin";
import { rbin } from "@grucloud/aws-client-rbin";
import * as v3 from "@grucloud/aws-client-rbin/v3";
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
  client: byName(bindings)(rbin),
  sdk,
  name: "RbinClient",
  model,
};

test("rbin sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(options));

test("rbin uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "ListRules" }));

test("rbin gives the errors of the AWS SDK for every code", () =>
  compareErrors({ ...options, action: "ListRules", format: "json" }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("rbin v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(v3Options));

test("rbin v3 sends every operation without its optional fields", () =>
  compareEmpty(v3Options));

test("rbin v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("rbin v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({ ...v3Options, action: "ListRules", format: "json" }));
