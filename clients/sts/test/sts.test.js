import test from "node:test";
import { pipe, get } from "riocuru";
import { sts } from "@grucloud/aws-client-sts";
import { config, expect, mock } from "../../../test-support/mock.js";

const identity = sts({
  ...config,
  fetch: mock({
    host: "sts.eu-west-1.amazonaws.com",
    scope: "/eu-west-1/sts/aws4_request",
    params: { Action: "GetCallerIdentity", Version: "2011-06-15" },
    xml: "<GetCallerIdentityResponse><GetCallerIdentityResult><Account>0123</Account></GetCallerIdentityResult></GetCallerIdentityResponse>",
  }),
});

test("STS regional endpoint and account string", () =>
  pipe("GetCallerIdentity", identity, get("Account"), expect("0123")));

const role = {
  RoleArn: "arn:aws:iam::123456789012:role/demo",
  RoleSessionName: "demo",
};

const assume = sts({
  ...config,
  fetch: mock({
    host: "sts.eu-west-1.amazonaws.com",
    scope: "/eu-west-1/sts/aws4_request",
    params: {
      Action: "AssumeRole",
      Version: "2011-06-15",
      ...role,
      "Tags.member.1.Key": "team",
      "Tags.member.1.Value": "demo",
    },
    xml: "<AssumeRoleResponse><AssumeRoleResult><Credentials><AccessKeyId>TEST</AccessKeyId><Expiration>2030-01-01T00:00:00Z</Expiration></Credentials></AssumeRoleResult></AssumeRoleResponse>",
  }),
});

test("STS AssumeRole serializes tags and decodes credential expiration", () =>
  pipe(
    "AssumeRole",
    (action) =>
      assume(action, { ...role, Tags: [{ Key: "team", Value: "demo" }] }),
    get("Credentials"),
    expect({ AccessKeyId: "TEST", Expiration: new Date("2030-01-01") }),
  ));
