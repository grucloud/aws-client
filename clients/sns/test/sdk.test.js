import test from "node:test";
import * as sdk from "@aws-sdk/client-sns";
import { sns } from "@grucloud/aws-client-sns";
import * as bindings from "../operations.js";
import { byName, toModel } from "../../../test/model.js";
import {
  compareErrors,
  compareOperations,
  compareRegions,
} from "../../../test/sdk.js";
import * as v3 from "@grucloud/aws-client-sns/v3";
import {
  asClient,
  compareExceptions,
  compareDefaults,
} from "../../../test/v3.js";

const model = toModel(bindings);

const options = { client: byName(bindings)(sns), sdk, name: "SNSClient" };

test("SNS sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...options, model }));

test("SNS uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "ListTopics" }));

test("SNS names every error as the AWS SDK does", () =>
  compareErrors({ ...options, model, action: "ListTopics" }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("SNS v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...v3Options, model }));

test("SNS v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("SNS v3 fills the same missing fields as the AWS SDK", () =>
  compareDefaults({ ...v3Options, model }));

test("SNS v3 names every error as the AWS SDK does", () =>
  compareErrors({ ...v3Options, model, action: "ListTopics" }));
