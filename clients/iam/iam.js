import { switchCase, eq, get, pipe } from "riocuru";
import { client, endpointFor, partition } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

// IAM is global: one region serves and signs all the regions of a partition.
const signingRegion = pipe(partition, get("globalRegion"));

const endpointForRegion = pipe(
  signingRegion,
  switchCase(
    eq("us-east-1"),
    "https://iam.amazonaws.com",
    eq("us-gov-west-1"),
    "https://iam.us-gov.amazonaws.com",
    endpointFor("iam"),
  ),
);

export const iam = client({
  service: "iam",
  model,
  endpointForRegion,
  signingRegion,
});
