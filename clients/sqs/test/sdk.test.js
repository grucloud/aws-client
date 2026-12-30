import test from "node:test";
import * as sdk from "@aws-sdk/client-sqs";
import { sqs } from "@grucloud/aws-client-sqs";
import * as v3 from "@grucloud/aws-client-sqs/v3";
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

// The queues of the samples are not URLs, and the MD5 are not the ones of the messages: see
// sqs.test.js.
const settings = { md5: false, logger: { warn: () => undefined } };

const options = {
  client: byName(bindings)(sqs),
  sdk,
  name: "SQSClient",
  settings,
};

test("SQS sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...options, model }));

test("SQS uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "ListQueues", isJson: true }));

test("SQS gives the errors of the AWS SDK for every code", () =>
  compareErrors({ ...options, model, action: "ListQueues", format: "json" }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("SQS v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...v3Options, model }));

test("SQS v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("SQS v3 fills the same missing fields as the AWS SDK", () =>
  compareDefaults({ ...v3Options, model }));

test("SQS v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...v3Options,
    model,
    action: "ListQueues",
    format: "json",
  }));
