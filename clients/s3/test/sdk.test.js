import test from "node:test";
import * as sdk from "@aws-sdk/client-s3";
import { s3 } from "@grucloud/aws-client-s3/all";
import * as bindings from "../operations.js";
import { toModel } from "../../../test/model.js";
import { compareOperations, compareRegions } from "../../../test/sdkRestXml.js";
import * as v3 from "@grucloud/aws-client-s3/v3";
import { asClient, compareExceptions } from "../../../test/v3.js";

const model = toModel(bindings);

const options = { client: s3, sdk, name: "S3Client", model };

test("S3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(options));

test("S3 uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "HeadBucket" }));

test("S3 lists the buckets with the endpoints of the AWS SDK", () =>
  compareRegions({ ...options, action: "ListBuckets" }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("S3 v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(v3Options));

test("S3 v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));
