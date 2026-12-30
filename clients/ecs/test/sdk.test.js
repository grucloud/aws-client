import test from "node:test";
import * as sdk from "@aws-sdk/client-ecs";
import { ecs } from "@grucloud/aws-client-ecs";
import * as v3 from "@grucloud/aws-client-ecs/v3";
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

const options = { client: byName(bindings)(ecs), sdk, name: "ECSClient" };

test("ECS sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...options, model }));

test("ECS uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "ListClusters", isJson: true }));

test("ECS gives the errors of the AWS SDK for every code", () =>
  compareErrors({ ...options, model, action: "ListClusters", format: "json" }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("ECS v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...v3Options, model }));

test("ECS v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("ECS v3 fills the same missing fields as the AWS SDK", () =>
  compareDefaults({ ...v3Options, model }));

test("ECS v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...v3Options,
    model,
    action: "ListClusters",
    format: "json",
  }));
