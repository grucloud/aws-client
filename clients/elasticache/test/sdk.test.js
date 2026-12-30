import test from "node:test";
import * as sdk from "@aws-sdk/client-elasticache";
import { elasticache } from "@grucloud/aws-client-elasticache";
import * as v3 from "@grucloud/aws-client-elasticache/v3";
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

const options = {
  client: byName(bindings)(elasticache),
  sdk,
  name: "ElastiCacheClient",
};

test("ElastiCache sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...options, model }));

test("ElastiCache uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "ListAllowedNodeTypeModifications" }));

test("ElastiCache gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...options,
    model,
    action: "ListAllowedNodeTypeModifications",
  }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("ElastiCache v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...v3Options, model }));

test("ElastiCache v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("ElastiCache v3 fills the same missing fields as the AWS SDK", () =>
  compareDefaults({ ...v3Options, model }));

test("ElastiCache v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...v3Options,
    model,
    action: "ListAllowedNodeTypeModifications",
  }));
