import test from "node:test";
import * as sdk from "@aws-sdk/client-account";
import { account } from "@grucloud/aws-client-account";
import * as bindings from "../operations.js";
import { byName, toModel } from "../../../test/model.js";
import {
  compareErrors,
  compareOperations,
  compareRegions,
} from "../../../test/sdk.js";
import * as v3 from "@grucloud/aws-client-account/v3";
import {
  asClient,
  compareExceptions,
  compareDefaults,
} from "../../../test/v3.js";

const model = toModel(bindings);

const options = {
  client: byName(bindings)(account),
  sdk,
  name: "AccountClient",
};

test("Account sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...options, model }));

test("Account uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "ListRegions", path: "/listRegions" }));

test("Account gives the errors of the AWS SDK for every code", () =>
  compareErrors({ ...options, model, action: "ListRegions", format: "json" }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("ACCOUNT v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...v3Options, model }));

test("ACCOUNT v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("ACCOUNT v3 fills the same missing fields as the AWS SDK", () =>
  compareDefaults({ ...v3Options, model }));

test("Account v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...v3Options,
    model,
    action: "ListRegions",
    format: "json",
  }));
