import { assign, eq, get, pipe, when } from "riocuru";
import { client, endpointFor, globalRegionOf } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

// Account Management is global: one region serves and signs all the regions of a partition.
export const account = client({
  service: "account",
  model,
  endpointForRegion: pipe(
    assign({ region: pipe(get("region"), globalRegionOf) }),
    endpointFor({ service: "account" }),
  ),
  signingRegion: globalRegionOf,
});
