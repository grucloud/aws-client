import { client, endpointFor, globalRegionOf } from "@grucloud/aws-client-core";
import { and, assign, eq, get, not, pipe, set, when } from "riocuru";
import { model } from "./operations.js";
export * from "./operations.js";

// Cost Explorer is global: one region serves and signs all the regions of a partition.
const isEuscPlain = and(
  eq(get("region"), "eusc-de-east-1"),
  not(get("useFipsEndpoint")),
);

const endpointForRegion = pipe(
  assign({ region: pipe(get("region"), globalRegionOf) }),
  when(isEuscPlain, set("useDualstackEndpoint", true)),
  endpointFor({ service: "ce" }),
);

export const costExplorer = client({
  service: "cost-explorer",
  model,
  signingName: "ce",
  endpointForRegion,
  signingRegion: globalRegionOf,
});
