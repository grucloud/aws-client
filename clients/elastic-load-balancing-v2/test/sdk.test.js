import test from "node:test";
import * as sdk from "@aws-sdk/client-elastic-load-balancing-v2";
import { elasticLoadBalancingV2 } from "@grucloud/aws-client-elastic-load-balancing-v2";
import * as bindings from "../operations.js";
import { byName, toModel } from "../../../test/model.js";
import {
  compareErrors,
  compareOperations,
  compareRegions,
} from "../../../test/sdk.js";
import * as v3 from "@grucloud/aws-client-elastic-load-balancing-v2/v3";
import {
  asClient,
  compareExceptions,
  compareDefaults,
} from "../../../test/v3.js";

const model = toModel(bindings);

const options = {
  client: byName(bindings)(elasticLoadBalancingV2),
  sdk,
  name: "ElasticLoadBalancingV2Client",
};

test("Elastic Load Balancing V2 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...options, model }));

test("Elastic Load Balancing V2 uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "DescribeLoadBalancers" }));

test("Elastic Load Balancing V2 names every error as the AWS SDK does", () =>
  compareErrors({ ...options, model, action: "DescribeLoadBalancers" }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("Elastic Load Balancing V2 v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...v3Options, model }));

test("Elastic Load Balancing V2 v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("Elastic Load Balancing V2 v3 fills the same missing fields as the AWS SDK", () =>
  compareDefaults({ ...v3Options, model }));

test("Elastic Load Balancing V2 v3 names every error as the AWS SDK does", () =>
  compareErrors({ ...v3Options, model, action: "DescribeLoadBalancers" }));
