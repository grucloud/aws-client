import test from "node:test";
import * as sdk from "@aws-sdk/client-route53resolver";
import { route53resolver } from "@grucloud/aws-client-route53resolver";
import * as v3 from "@grucloud/aws-client-route53resolver/v3";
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
  client: byName(bindings)(route53resolver),
  sdk,
  name: "Route53ResolverClient",
};

test("Route53Resolver sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...options, model }));

test("Route53Resolver uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({
    ...options,
    action: "ListResolverEndpoints",
    isJson: true,
  }));

test("Route53Resolver gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...options,
    model,
    action: "ListResolverEndpoints",
    format: "json",
  }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("Route53Resolver v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...v3Options, model }));

test("Route53Resolver v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("Route53Resolver v3 fills the same missing fields as the AWS SDK", () =>
  compareDefaults({ ...v3Options, model }));

test("Route53Resolver v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...v3Options,
    model,
    action: "ListResolverEndpoints",
    format: "json",
  }));
