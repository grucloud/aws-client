import test from "node:test";
import * as sdk from "@aws-sdk/client-route-53-domains";
import { route53Domains } from "@grucloud/aws-client-route-53-domains";
import * as v3 from "@grucloud/aws-client-route-53-domains/v3";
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
  client: byName(bindings)(route53Domains),
  sdk,
  name: "Route53DomainsClient",
};

test("Route53Domains sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...options, model }));

test("Route53Domains uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "ListDomains", isJson: true }));

test("Route53Domains gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...options,
    model,
    action: "ListDomains",
    format: "json",
  }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("Route53Domains v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...v3Options, model }));

test("Route53Domains v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("Route53Domains v3 fills the same missing fields as the AWS SDK", () =>
  compareDefaults({ ...v3Options, model }));

test("Route53Domains v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...v3Options,
    model,
    action: "ListDomains",
    format: "json",
  }));
