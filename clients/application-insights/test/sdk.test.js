import test from "node:test";
import * as sdk from "@aws-sdk/client-application-insights";
import { applicationInsights } from "@grucloud/aws-client-application-insights";
import * as v3 from "@grucloud/aws-client-application-insights/v3";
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
  client: byName(bindings)(applicationInsights),
  sdk,
  name: "ApplicationInsightsClient",
};

test("Application Insights sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...options, model }));

test("Application Insights uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "ListApplications", isJson: true }));

test("Application Insights gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...options,
    model,
    action: "ListApplications",
    format: "json",
  }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("Application Insights v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...v3Options, model }));

test("Application Insights v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("Application Insights v3 fills the same missing fields as the AWS SDK", () =>
  compareDefaults({ ...v3Options, model }));

test("Application Insights v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...v3Options,
    model,
    action: "ListApplications",
    format: "json",
  }));
