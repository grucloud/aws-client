import test from "node:test";
import { get, pipe, set, when } from "riocuru";
import * as sdk from "@aws-sdk/client-s3-control";
import { s3Control } from "@grucloud/aws-client-s3-control";
import * as v3 from "@grucloud/aws-client-s3-control/v3";
import * as bindings from "../operations.js";
import { byName, toModel } from "../../../test/model.js";
import { compareErrors } from "../../../test/sdk.js";
import { compareOperations, compareRegions } from "../../../test/sdkRestXml.js";
import { asClient, compareExceptions } from "../../../test/v3.js";

const model = toModel(bindings);

const fixInput = pipe(
  when(get("AccountId"), set("AccountId", "123456789012")),
  when(get("OutpostId"), set("OutpostId", "op-1234567890abcdef0")),
);

const options = {
  client: byName(bindings)(s3Control),
  sdk,
  name: "S3ControlClient",
  model,
  fixInput,
};

test("S3 Control sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(options));

test("S3 Control uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "ListAccessPoints" }));

test("S3 Control gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...options,
    action: "ListAccessPoints",
    input: { AccountId: "123456789012" },
    format: "restXml",
  }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("S3 Control v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(v3Options));

test("S3 Control v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("S3 Control v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...v3Options,
    action: "ListAccessPoints",
    input: { AccountId: "123456789012" },
    format: "restXml",
  }));
