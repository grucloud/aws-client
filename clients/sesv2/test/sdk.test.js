import test from "node:test";
import { assign, get, omit, pipe } from "riocuru";
import * as sdk from "@aws-sdk/client-sesv2";
import { sesv2 } from "@grucloud/aws-client-sesv2";
import * as v3 from "@grucloud/aws-client-sesv2/v3";
import * as bindings from "../operations.js";
import { byName, toModel } from "../../../test/model.js";
import { compareErrors } from "../../../test/sdk.js";
import {
  compareOperations,
  compareRegions,
} from "../../../test/sdkRestJson.js";
import { asClient, compareExceptions } from "../../../test/v3.js";

const baseModel = toModel(bindings);

const withoutEndpointId = assign({
  input: pipe(
    get("input"),
    assign({ body: pipe(get("body"), omit(["EndpointId"])) }),
  ),
});

// SendEmail and SendBulkEmail with EndpointId use SES global endpoints (SigV4a).
const model = {
  ...baseModel,
  operations: {
    ...baseModel.operations,
    SendBulkEmail: withoutEndpointId(baseModel.operations.SendBulkEmail),
    SendEmail: withoutEndpointId(baseModel.operations.SendEmail),
  },
};

const options = {
  client: byName(bindings)(sesv2),
  sdk,
  name: "SESv2Client",
  model,
};

test("SESv2 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(options));

test("SESv2 uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "ListConfigurationSets" }));

test("SESv2 gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...options,
    action: "ListConfigurationSets",
    format: "json",
  }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("SESv2 v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(v3Options));

test("SESv2 v3 sends every operation without its optional fields", () =>
  compareOperations({ ...v3Options, isMinimal: true }));

test("SESv2 v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("SESv2 v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...v3Options,
    action: "ListConfigurationSets",
    format: "json",
  }));
