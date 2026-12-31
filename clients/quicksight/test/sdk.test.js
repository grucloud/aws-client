import test from "node:test";
import * as sdk from "@aws-sdk/client-quicksight";
import { quicksight } from "@grucloud/aws-client-quicksight";
import * as bindings from "../operations.js";
import { byName, toModel } from "../../../test/model.js";
import {
  compareOperations,
  compareRegions,
} from "../../../test/sdkRestJson.js";
import { compareErrors } from "../../../test/sdk.js";

const model = toModel(bindings);

const options = {
  client: byName(bindings)(quicksight),
  sdk,
  name: "QuickSightClient",
  model,
};

test("QuickSight sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(options));

test("QuickSight uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "ListApprovalPolicies" }));

test("QuickSight gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...options,
    action: "ListApprovalPolicies",
    format: "json",
  }));
