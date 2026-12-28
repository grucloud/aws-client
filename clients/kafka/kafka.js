import { client, endpointFor, partition } from "@grucloud/aws-client-core";
import {
  and,
  eq,
  get,
  isIn,
  not,
  or,
  pipe,
  set,
  switchCase,
  when,
} from "riocuru";
import { model } from "./operations.js";
export * from "./operations.js";

const prefixOf = pipe(get("region"), partition, get("prefix"));

const isGov = pipe(prefixOf, eq("us-gov-"));

const isApiDualstack = and(
  get("useDualstackEndpoint"),
  or(
    pipe(prefixOf, isIn(["", "us-gov-"])),
    and(not(get("useFipsEndpoint")), pipe(prefixOf, isIn(["cn-", "eusc-"]))),
  ),
);

export const kafka = client({
  service: "kafka",
  model,
  endpointForRegion: pipe(
    when(isGov, set("useFipsEndpoint", false)),
    switchCase(
      isApiDualstack,
      endpointFor({ service: "kafka-api" }),
      endpointFor({ service: "kafka" }),
    ),
  ),
});
