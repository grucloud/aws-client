import { client, endpointFor, globalRegionOf } from "@grucloud/aws-client-core";
import { eq, evolve, get, pipe, set, when } from "riocuru";
import { model } from "./operations.js";
export * from "./operations.js";

// Organizations is global: one region serves and signs all the regions of a partition.
const endpointForRegion = pipe(
  evolve({ region: globalRegionOf }),
  // In GovCloud, FIPS has no endpoint of its own.
  when(eq(get("region"), "us-gov-west-1"), set("useFipsEndpoint", false)),
  endpointFor({ service: "organizations" }),
);

export const organizations = client({
  service: "organizations",
  model,
  endpointForRegion,
  signingRegion: globalRegionOf,
});
