import test from "node:test";
import * as sdk from "@aws-sdk/client-quicksight";
import * as v3 from "@grucloud/aws-client-quicksight/v3";
import * as bindings from "../operations.js";
import { toModel } from "../../../test/model.js";
import { compareEmpty, compareOperations } from "../../../test/sdkRestJson.js";
import { compareErrors } from "../../../test/sdk.js";
import { asClient, compareExceptions } from "../../../test/v3.js";

// In another file than sdk.test.js, to run at the same time: its types are the largest of all.

const name = "QuickSightClient";

const options = {
  client: asClient({ v3, name }),
  v3,
  sdk,
  name,
  model: toModel(bindings),
};

test("QuickSight v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations(options));

test("QuickSight v3 sends every operation without its optional fields", () =>
  compareEmpty(options));

test("QuickSight v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(options));

test("QuickSight v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...options,
    action: "ListApprovalPolicies",
    format: "json",
  }));
