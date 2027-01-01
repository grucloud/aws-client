import { eq, evolve, pipe, when } from "riocuru";
import { client, endpointFor, globalRegionOf } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

// Account Management is global: one region serves and signs all the regions of a partition.
export const account = client({
  service: "account",
  model,
  endpointForRegion: pipe(
    evolve({ region: globalRegionOf }),
    endpointFor({ service: "account" }),
  ),
  signingRegion: globalRegionOf,
});
