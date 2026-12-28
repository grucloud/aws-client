import { and, eq, get, not, pipe, switchCase } from "riocuru";
import { client, endpointFor, partition } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

const isAwsFips = and(
  get("useFipsEndpoint"),
  not(get("useDualstackEndpoint")),
  pipe(get("region"), partition, get("suffix"), eq("amazonaws.com")),
);

const endpointForRegion = switchCase(
  isAwsFips,
  ({ region }) => `https://api-fips.sagemaker.${region}.amazonaws.com`,
  endpointFor({ service: "api.sagemaker" }),
);

export const sagemaker = client({
  service: "sagemaker",
  model,
  endpointForRegion,
});
