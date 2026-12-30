import test from "node:test";
import * as sdk from "@aws-sdk/client-cloudwatch-logs";
import { cloudwatchLogs } from "@grucloud/aws-client-cloudwatch-logs";
import * as v3 from "@grucloud/aws-client-cloudwatch-logs/v3";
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
  client: byName(bindings)(cloudwatchLogs),
  sdk,
  name: "CloudWatchLogsClient",
};

test("CloudWatch Logs sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...options, model }));

test("CloudWatch Logs uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "DescribeLogGroups", isJson: true }));

test("CloudWatch Logs gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...options,
    model,
    action: "DescribeLogGroups",
    format: "json",
  }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("CloudWatch Logs v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...v3Options, model }));

test("CloudWatch Logs v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("CloudWatch Logs v3 fills the same missing fields as the AWS SDK", () =>
  compareDefaults({ ...v3Options, model }));

test("CloudWatch Logs v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...v3Options,
    model,
    action: "DescribeLogGroups",
    format: "json",
  }));
