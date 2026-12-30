import test from "node:test";
import * as sdk from "@aws-sdk/client-route-53";
import { route53 } from "@grucloud/aws-client-route-53";
import * as v3 from "@grucloud/aws-client-route-53/v3";
import * as bindings from "../operations.js";
import { byName, toModel } from "../../../test/model.js";
import { compareErrors } from "../../../test/sdk.js";
import { compareOperations, compareRegions } from "../../../test/sdkRestXml.js";
import { asClient, compareExceptions } from "../../../test/v3.js";

const model = toModel(bindings);

const options = {
  client: byName(bindings)(route53),
  sdk,
  name: "Route53Client",
  model,
};

test("Route 53 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(options));

test("Route 53 uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "ListHostedZones" }));

test("Route 53 gives the errors of the AWS SDK for every code", () =>
  compareErrors({ ...options, action: "ListHostedZones", format: "restXml" }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("Route 53 v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(v3Options));

test("Route 53 v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("Route 53 v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...v3Options,
    action: "ListHostedZones",
    format: "restXml",
  }));
