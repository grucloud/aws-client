import test from "node:test";
import * as sdk from "@aws-sdk/client-elastic-beanstalk";
import { elasticBeanstalk } from "@grucloud/aws-client-elastic-beanstalk";
import * as v3 from "@grucloud/aws-client-elastic-beanstalk/v3";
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
  client: byName(bindings)(elasticBeanstalk),
  sdk,
  name: "ElasticBeanstalkClient",
};

test("Elastic Beanstalk sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...options, model }));

test("Elastic Beanstalk uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "ListAvailableSolutionStacks" }));

test("Elastic Beanstalk gives the errors of the AWS SDK for every code", () =>
  compareErrors({ ...options, model, action: "ListAvailableSolutionStacks" }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("Elastic Beanstalk v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...v3Options, model }));

test("Elastic Beanstalk v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("Elastic Beanstalk v3 fills the same missing fields as the AWS SDK", () =>
  compareDefaults({ ...v3Options, model }));

test("Elastic Beanstalk v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...v3Options,
    model,
    action: "ListAvailableSolutionStacks",
  }));
