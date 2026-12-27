import test from "node:test";
import * as sdk from "@aws-sdk/client-ec2";
import { ec2 } from "@grucloud/aws-client-ec2";
import model from "../ec2.json" with { type: "json" };
import { compareOperations, compareRegions } from "../../../test/sdk.js";

const options = { client: ec2, sdk, name: "EC2Client", ec2Query: true };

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
