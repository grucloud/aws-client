import { client, endpointFor, partition } from "@grucloud/aws-client-core";
import { eq, get, pipe, set, when } from "riocuru";
import { model } from "./operations.js";
export * from "./operations.js";

const isGov = pipe(get("region"), partition, get("prefix"), eq("us-gov-"));

export const cloudwatch = client({
  service: "cloudwatch",
  model,
  signingName: "monitoring",
  endpointForRegion: pipe(
    when(isGov, set("useFipsEndpoint", false)),
    endpointFor({ service: "monitoring" }),
  ),
});
