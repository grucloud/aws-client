import test from "node:test";
import assert from "node:assert/strict";
import { pipe, reject } from "riocuru";
import { ec2 } from "@grucloud/aws-client-ec2";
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
    "DescribeInstances",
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
    ec2({
      ...config,
      fetch: () =>
        new Response(
          "<Response><Errors><Error><Code>UnauthorizedOperation</Code><Message>denied</Message></Error></Errors><RequestID>xyz</RequestID></Response>",
          { status: 403 },
        ),
    })("DescribeInstances"),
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
    "DescribeRegions",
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
  assert.rejects(unsent("DescribeInstances", { InstanceIds }), {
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
