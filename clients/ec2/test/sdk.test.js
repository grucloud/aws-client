import test from "node:test";
import * as sdk from "@aws-sdk/client-ec2";
import { ec2 } from "@grucloud/aws-client-ec2";
import * as bindings from "../operations.js";
import { byName, toModel } from "../../../test/model.js";
import {
  compareErrors,
  compareOperations,
  compareRegions,
} from "../../../test/sdk.js";
import * as v3 from "@grucloud/aws-client-ec2/v3";
import {
  asClient,
  compareExceptions,
  compareDefaults,
} from "../../../test/v3.js";

const model = toModel(bindings);

const options = {
  client: byName(bindings)(ec2),
  sdk,
  name: "EC2Client",
  ec2Query: true,
};

const groupId = { "NetworkInterfaces.Groups": "groupId" };

const securityGroupId = { "NetworkInterfaces.Groups": "SecurityGroupId" };

// The elements of these lists are not called item.
const names = {
  CreateLaunchTemplateVersion: groupId,
  DescribeLaunchTemplateVersions: groupId,
  GetLaunchTemplateData: groupId,
  DescribeInstanceTypes: { "InferenceAcceleratorInfo.Accelerators": "member" },
  DescribeSpotFleetRequests: securityGroupId,
  DescribeSpotInstanceRequests: securityGroupId,
  RequestSpotInstances: securityGroupId,
};

test("EC2 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...options, model, names }));

test("EC2 uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "DescribeRegions" }));

test("EC2 gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...options,
    model,
    action: "DescribeRegions",
    format: "ec2",
  }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("EC2 v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...v3Options, model, names }));

test("EC2 v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

// The SDK also signs a URL for CopySnapshot.
test("EC2 v3 fills the same missing fields as the AWS SDK", () =>
  compareDefaults({ ...v3Options, model, except: ["CopySnapshot"] }));

test("EC2 v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...v3Options,
    model,
    action: "DescribeRegions",
    format: "ec2",
  }));
