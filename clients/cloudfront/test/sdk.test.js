import test from "node:test";
import * as sdk from "@aws-sdk/client-cloudfront";
import { cloudfront } from "@grucloud/aws-client-cloudfront";
import * as v3 from "@grucloud/aws-client-cloudfront/v3";
import * as bindings from "../operations.js";
import { byName, toModel } from "../../../test/model.js";
import { compareErrors } from "../../../test/sdk.js";
import { compareOperations, compareRegions } from "../../../test/sdkRestXml.js";
import { asClient, compareExceptions } from "../../../test/v3.js";

const model = toModel(bindings);

const options = {
  client: byName(bindings)(cloudfront),
  sdk,
  name: "CloudFrontClient",
  model,
};

test("CloudFront sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(options));

test("CloudFront uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "ListDistributions" }));

test("CloudFront gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...options,
    action: "ListDistributions",
    format: "restXml",
  }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("CloudFront v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(v3Options));

test("CloudFront v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("CloudFront v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...v3Options,
    action: "ListDistributions",
    format: "restXml",
  }));
