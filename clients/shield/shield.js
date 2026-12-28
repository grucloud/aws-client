import {
  and,
  eq,
  get,
  identity,
  not,
  pipe,
  set,
  switchCase,
  when,
} from "riocuru";
import { client, endpointFor, partition } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

const isAwsGlobal = and(
  pipe(get("region"), partition, get("prefix"), eq("")),
  not(get("useDualstackEndpoint")),
  not(get("endpoint")),
);

const endpointForRegion = pipe(
  when(isAwsGlobal, set("region", "us-east-1")),
  endpointFor({ service: "shield" }),
);

const adapter = switchCase(
  isAwsGlobal,
  () => () => set("region", "us-east-1"),
  () => () => identity,
);

export const shield = client({
  service: "shield",
  model,
  endpointForRegion,
  adapter,
});
