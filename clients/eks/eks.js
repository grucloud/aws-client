import { client, endpointFor, partition } from "@grucloud/aws-client-core";
import { and, eq, get, not, pipe, switchCase } from "riocuru";
import { model } from "./operations.js";
export * from "./operations.js";

const isAwsFipsOnly = and(
  pipe(get("region"), partition, get("prefix"), eq("")),
  get("useFipsEndpoint"),
  not(get("useDualstackEndpoint")),
);

export const eks = client({
  service: "eks",
  model,
  endpointForRegion: switchCase(
    isAwsFipsOnly,
    ({ region }) => new URL(`https://fips.eks.${region}.amazonaws.com`),
    endpointFor({ service: "eks", isGovFips: true }),
  ),
});
