import test from "node:test";
import { get, map, omit, pipe } from "riocuru";
import * as sdk from "@aws-sdk/client-kinesis";
import { kinesis } from "@grucloud/aws-client-kinesis";
import * as v3 from "@grucloud/aws-client-kinesis/v3";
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

const baseModel = toModel(bindings);

// ARN-based account endpoint routing requires valid ARNs.
const withoutArns = ([input, ...rest]) => [
  pipe(
    input,
    omit([
      "StreamARN",
      "StreamId",
      "ConsumerARN",
      "ResourceARN",
      "ChannelARN",
      "QueueARN",
    ]),
  ),
  ...rest,
];

const model = {
  ...baseModel,
  operations: pipe(baseModel, get("operations"), map(withoutArns)),
};

const options = {
  client: byName(bindings)(kinesis),
  sdk,
  name: "KinesisClient",
};

test("Kinesis sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...options, model }));

test("Kinesis uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "ListChannels", isJson: true }));

test("Kinesis gives the errors of the AWS SDK for every code", () =>
  compareErrors({ ...options, model, action: "ListChannels", format: "json" }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("Kinesis v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...v3Options, model }));

test("Kinesis v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("Kinesis v3 fills the same missing fields as the AWS SDK", () =>
  compareDefaults({ ...v3Options, model }));

test("Kinesis v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...v3Options,
    model,
    action: "ListChannels",
    format: "json",
  }));
