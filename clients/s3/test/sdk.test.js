import test from "node:test";
import { flatMap, forEach, pipe } from "riocuru";
import * as sdk from "@aws-sdk/client-s3";
import { s3 } from "@grucloud/aws-client-s3";
import * as bindings from "../operations.js";
import { byName, toModel } from "../../../test/model.js";
import { compareOperations, compareRegions } from "../../../test/sdkRestXml.js";
import { compareErrors } from "../../../test/sdk.js";
import * as v3 from "@grucloud/aws-client-s3/v3";
import { asClient, compareExceptions } from "../../../test/v3.js";

const model = toModel(bindings);

const options = { client: byName(bindings)(s3), sdk, name: "S3Client", model };

test("S3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(options));

test("S3 uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "HeadBucket" }));

test("S3 lists the buckets with the endpoints of the AWS SDK", () =>
  compareRegions({ ...options, action: "ListBuckets" }));

test("S3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({ ...options, action: "ListBuckets", format: "restXml" }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("S3 v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(v3Options));

const MODES = ["WHEN_REQUIRED", "WHEN_SUPPORTED"];

const ALGORITHMS = ["CRC32", "SHA1", "SHA256"];

const settings = pipe(
  MODES,
  flatMap((mode) => ALGORITHMS.map((algorithm) => ({ mode, algorithm }))),
);

test("S3 v3 computes the checksums of the AWS SDK for every operation", () =>
  pipe(
    settings,
    forEach((setting) => compareOperations({ ...v3Options, ...setting })),
  ));

test("S3 computes the checksums of the AWS SDK for every operation", () =>
  compareOperations({ ...options, algorithm: "SHA256" }));

test("S3 v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("S3 v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({ ...v3Options, action: "ListBuckets", format: "restXml" }));
