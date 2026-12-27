import { keys, switchCase, eq, get, pipe } from "riocuru";
import { client, endpointFor, partition } from "@grucloud/aws-client-core";
import model from "./iam.json" with { type: "json" };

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

export const operations = Object.freeze(keys(model.operations));

export const iam = client({
  service: "iam",
  model,
  endpointForRegion,
  signingRegion,
});
