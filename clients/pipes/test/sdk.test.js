import test from "node:test";
import * as sdk from "@aws-sdk/client-pipes";
import { pipes } from "@grucloud/aws-client-pipes";
import * as v3 from "@grucloud/aws-client-pipes/v3";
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
  client: byName(bindings)(pipes),
  sdk,
  name: "PipesClient",
  model,
};

test("Pipes sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(options));

test("Pipes uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "ListPipes" }));

test("Pipes gives the errors of the AWS SDK for every code", () =>
  compareErrors({ ...options, action: "ListPipes", format: "json" }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("Pipes v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(v3Options));

test("Pipes v3 sends every operation without its optional fields", () =>
  compareEmpty(v3Options));

test("Pipes v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("Pipes v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({ ...v3Options, action: "ListPipes", format: "json" }));
