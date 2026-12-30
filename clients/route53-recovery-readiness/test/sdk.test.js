import test from "node:test";
import * as sdk from "@aws-sdk/client-route53-recovery-readiness";
import { route53RecoveryReadiness } from "@grucloud/aws-client-route53-recovery-readiness";
import * as v3 from "@grucloud/aws-client-route53-recovery-readiness/v3";
import * as bindings from "../operations.js";
import { byName, toModel } from "../../../test/model.js";
import {
  compareEmpty,
  compareOperations,
  compareRegions,
} from "../../../test/sdkRestJson.js";
import { compareErrors } from "../../../test/sdk.js";
import { asClient, compareExceptions } from "../../../test/v3.js";

const model = toModel(bindings);

const options = {
  client: byName(bindings)(route53RecoveryReadiness),
  sdk,
  name: "Route53RecoveryReadinessClient",
  model,
};

test("Route53 Recovery Readiness sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(options));

test("Route53 Recovery Readiness uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "ListCells" }));

test("Route53 Recovery Readiness gives the errors of the AWS SDK for every code", () =>
  compareErrors({ ...options, action: "ListCells", format: "json" }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("Route53 Recovery Readiness v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(v3Options));

test("Route53 Recovery Readiness v3 sends every operation without its optional fields", () =>
  compareEmpty(v3Options));

test("Route53 Recovery Readiness v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("Route53 Recovery Readiness v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({ ...v3Options, action: "ListCells", format: "json" }));
