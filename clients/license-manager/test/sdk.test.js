import test from "node:test";
import * as sdk from "@aws-sdk/client-license-manager";
import { licenseManager } from "@grucloud/aws-client-license-manager";
import * as v3 from "@grucloud/aws-client-license-manager/v3";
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
  client: byName(bindings)(licenseManager),
  sdk,
  name: "LicenseManagerClient",
};

test("LicenseManager sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...options, model }));

test("LicenseManager uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({
    ...options,
    action: "ListDistributedGrants",
    isJson: true,
  }));

test("LicenseManager gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...options,
    model,
    action: "ListDistributedGrants",
    format: "json",
  }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("LicenseManager v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...v3Options, model }));

test("LicenseManager v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("LicenseManager v3 fills the same missing fields as the AWS SDK", () =>
  compareDefaults({ ...v3Options, model }));

test("LicenseManager v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...v3Options,
    model,
    action: "ListDistributedGrants",
    format: "json",
  }));
