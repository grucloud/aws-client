import { client, endpointFor, partition } from "@grucloud/aws-client-core";
import { and, eq, get, not, pipe, switchCase } from "riocuru";
import { model } from "./operations.js";
export * from "./operations.js";

const isAwsFipsOnly = and(
  pipe(get("region"), partition, get("prefix"), eq("")),
  get("useFipsEndpoint"),
  not(get("useDualstackEndpoint")),
);

export const batch = client({
  service: "batch",
  model,
  endpointForRegion: switchCase(
    isAwsFipsOnly,
    ({ region }) => new URL(`https://fips.batch.${region}.amazonaws.com`),
    endpointFor({ service: "batch", isGovFips: true }),
  ),
});
