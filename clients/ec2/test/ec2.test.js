import test from "node:test";
import assert from "node:assert/strict";
import { pipe, applyTo, get, reject } from "riocuru";
import {
  ec2,
  DescribeInstances,
  DescribeRegions,
  DescribeSpotPriceHistory,
  GetLaunchTemplateData,
} from "@grucloud/aws-client-ec2";
import { ListObjectsV2 } from "@grucloud/aws-client-s3";
import { config, expect, mock } from "../../../test/mock.js";

const describe = ec2({
  ...config,
  fetch: mock({
    host: "ec2.eu-west-1.amazonaws.com",
    scope: "/eu-west-1/ec2/aws4_request",
    params: {
      Action: "DescribeInstances",
      Version: "2016-11-15",
      "InstanceId.1": "i-1",
      "Filter.1.Name": "tag:env",
      "Filter.1.Value.1": "dev",
      DryRun: "false",
    },
    xml: "<DescribeInstancesResponse><requestId>abc</requestId><reservationSet><item><instancesSet><item><instanceId>i-1</instanceId><instanceState><code>16</code></instanceState></item></instancesSet></item></reservationSet></DescribeInstancesResponse>",
  }),
});

test("EC2 flattened lists, XML aliases and numeric values", () =>
  pipe(
    DescribeInstances,
    (action) =>
      describe(action, {
        InstanceIds: ["i-1"],
        Filters: [{ Name: "tag:env", Values: ["dev"] }],
        DryRun: false,
      }),
    expect({
      Reservations: [
        { Instances: [{ InstanceId: "i-1", State: { Code: 16 } }] },
      ],
      $metadata: { requestId: "abc", httpStatusCode: 200 },
    }),
  ));

test("EC2 errors", () =>
  assert.rejects(
    pipe(
      {
        ...config,
        fetch: () =>
          new Response(
            "<Response><Errors><Error><Code>UnauthorizedOperation</Code><Message>denied</Message></Error></Errors><RequestID>xyz</RequestID></Response>",
            { status: 403 },
          ),
      },
      ec2,
      applyTo(DescribeInstances),
    ),
    {
      name: "UnauthorizedOperation",
      message: "denied",
      $metadata: { httpStatusCode: 403, requestId: "xyz" },
    },
  ));

const regions = ec2({
  ...config,
  fetch: mock({
    host: "ec2.eu-west-1.amazonaws.com",
    scope: "/eu-west-1/ec2/aws4_request",
    params: {
      Action: "DescribeRegions",
      Version: "2016-11-15",
      AllRegions: "true",
    },
    xml: "<DescribeRegionsResponse><requestId>r</requestId><regionInfo><item><regionName>eu-west-1</regionName></item><item><regionName>us-east-1</regionName></item></regionInfo></DescribeRegionsResponse>",
  }),
});

test("EC2 DescribeRegions returns multiple regions in order", () =>
  pipe(
    DescribeRegions,
    (action) => regions(action, { AllRegions: true }),
    expect({
      Regions: [{ RegionName: "eu-west-1" }, { RegionName: "us-east-1" }],
      $metadata: { requestId: "r", httpStatusCode: 200 },
    }),
  ));

const unsent = ec2({
  ...config,
  fetch: () => reject(new Error("unexpected network request")),
});

const refuses = ({ InstanceIds, message }) =>
  assert.rejects(unsent(DescribeInstances, { InstanceIds }), {
    name: "TypeError",
    message,
  });

test("EC2 refuses a string instead of a list", () =>
  refuses({ InstanceIds: "i-1", message: "Expected a list for InstanceId" }));

test("EC2 refuses a null item in a list", () =>
  refuses({
    InstanceIds: ["i-1", null],
    message: "Expected a value for InstanceId.2",
  }));

const prices = ({ StartTime, params }) =>
  ec2({
    ...config,
    fetch: mock({
      host: "ec2.eu-west-1.amazonaws.com",
      scope: "/eu-west-1/ec2/aws4_request",
      params: {
        Action: "DescribeSpotPriceHistory",
        Version: "2016-11-15",
        ...params,
      },
      xml: "<DescribeSpotPriceHistoryResponse/>",
    }),
  })(DescribeSpotPriceHistory, { StartTime });

test("EC2 sends a date", () =>
  prices({
    StartTime: new Date("2026-01-01"),
    params: { StartTime: "2026-01-01T00:00:00.000Z" },
  }));

const invalidDate = {
  name: "TypeError",
  message: "Expected a valid Date for StartTime",
};

test("EC2 refuses a date given as text", () =>
  assert.rejects(prices({ StartTime: "2026-01-01" }), invalidDate));

test("EC2 refuses an invalid date", () =>
  assert.rejects(prices({ StartTime: new Date("soon") }), invalidDate));

test("EC2 decodes the security groups of a launch template", () =>
  pipe(
    GetLaunchTemplateData,
    ec2({
      ...config,
      fetch: () =>
        new Response(
          "<GetLaunchTemplateDataResponse><launchTemplateData><networkInterfaceSet><item><groupSet><groupId>sg-1</groupId><groupId>sg-2</groupId></groupSet></item></networkInterfaceSet></launchTemplateData></GetLaunchTemplateDataResponse>",
        ),
    }),
    get("LaunchTemplateData.NetworkInterfaces.0.Groups"),
    expect(["sg-1", "sg-2"]),
  ));

test("EC2 refuses an operation belonging to S3 before sending", () =>
  assert.rejects(unsent(ListObjectsV2), /Unknown ec2 action: ListObjectsV2/));

test("the named client rejects string actions", () =>
  assert.rejects(
    unsent("DescribeInstances"),
    /Unknown ec2 action: DescribeInstances/,
  ));
