import test from "node:test";
import * as sdk from "@aws-sdk/client-mediapackage";
import { mediapackage } from "@grucloud/aws-client-mediapackage";
import * as v3 from "@grucloud/aws-client-mediapackage/v3";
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
  client: byName(bindings)(mediapackage),
  sdk,
  name: "MediaPackageClient",
  model,
};

test("MediaPackage sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(options));

test("MediaPackage uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "ListChannels" }));

test("MediaPackage gives the errors of the AWS SDK for every code", () =>
  compareErrors({ ...options, action: "ListChannels", format: "json" }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("MediaPackage v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(v3Options));

test("MediaPackage v3 sends every operation without its optional fields", () =>
  compareEmpty(v3Options));

test("MediaPackage v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("MediaPackage v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({ ...v3Options, action: "ListChannels", format: "json" }));
