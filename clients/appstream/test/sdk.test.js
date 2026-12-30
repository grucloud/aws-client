import test from "node:test";
import * as sdk from "@aws-sdk/client-appstream";
import { appstream } from "@grucloud/aws-client-appstream";
import * as v3 from "@grucloud/aws-client-appstream/v3";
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
  client: byName(bindings)(appstream),
  sdk,
  name: "AppStreamClient",
};

test("AppStream sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...options, model }));

test("AppStream uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "DescribeStacks", isJson: true }));

test("AppStream gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...options,
    model,
    action: "DescribeStacks",
    format: "json",
  }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("AppStream v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...v3Options, model }));

test("AppStream v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("AppStream v3 fills the same missing fields as the AWS SDK", () =>
  compareDefaults({ ...v3Options, model }));

test("AppStream v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...v3Options,
    model,
    action: "DescribeStacks",
    format: "json",
  }));
