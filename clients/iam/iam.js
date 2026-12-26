import { keys, switchCase, callProp } from "riocuru";
import { client } from "@grucloud/aws-client-core";
import model from "./iam.json" with { type: "json" };

const china = callProp("startsWith", "cn-");

const gov = callProp("startsWith", "us-gov-");

const endpointForRegion = switchCase(
  china,
  "https://iam.cn-north-1.amazonaws.com.cn",
  gov,
  "https://iam.us-gov.amazonaws.com",
  "https://iam.amazonaws.com",
);

const signingRegion = switchCase(
  china,
  "cn-north-1",
  gov,
  "us-gov-west-1",
  "us-east-1",
);

export const operations = Object.freeze(keys(model.operations));

export const iam = client({
  service: "iam",
  model,
  endpointForRegion,
  signingRegion,
});
