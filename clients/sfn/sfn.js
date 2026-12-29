import { client, endpointFor } from "@grucloud/aws-client-core";
import {
  and,
  eq,
  get,
  identity,
  pipe,
  set,
  switchCase,
  startsWith,
} from "riocuru";
import { model } from "./operations.js";
export * from "./operations.js";

// In GovCloud the dual-stack endpoints always have the FIPS name,
// and the other endpoint of us-gov-west-1 never has it.
const setFips = switchCase(
  and(
    get("useDualstackEndpoint"),
    pipe(get("region"), startsWith("us-gov-")),
  ),
  set("useFipsEndpoint", true),
  eq(get("region"), "us-gov-west-1"),
  set("useFipsEndpoint", false),
  identity,
);

export const sfn = client({
  service: "sfn",
  signingName: "states",
  model,
  endpointForRegion: pipe(setFips, endpointFor({ service: "states" })),
});
