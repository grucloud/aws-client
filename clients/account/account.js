import { assign, eq, get, pipe, when } from "riocuru";
import { client, endpointFor, partition } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

// Account Management is global: one region serves and signs all the regions of a partition.
const signingRegion = pipe(
  partition,
  get("globalRegion"),
  when(eq("cn-north-1"), "cn-northwest-1"),
);

export const account = client({
  service: "account",
  model,
  endpointForRegion: pipe(
    assign({ region: pipe(get("region"), signingRegion) }),
    endpointFor({ service: "account" }),
  ),
  signingRegion,
});
