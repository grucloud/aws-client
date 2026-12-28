import {
  client,
  endpointFor,
  globalRegionOf,
  partition,
} from "@grucloud/aws-client-core";
import {
  and,
  assign,
  eq,
  get,
  identity,
  not,
  pipe,
  set,
  switchCase,
} from "riocuru";
import { model } from "./operations.js";
export * from "./operations.js";

const isAwsNonFips = and(
  pipe(get("region"), partition, get("prefix"), eq("")),
  not(get("useFipsEndpoint")),
);

const endpointForRegion = switchCase(
  isAwsNonFips,
  switchCase(
    get("useDualstackEndpoint"),
    "https://arc-recovery-control-config.us-west-2.api.aws",
    "https://route53-recovery-control-config.us-west-2.amazonaws.com",
  ),
  pipe(
    assign({ region: pipe(get("region"), globalRegionOf) }),
    endpointFor({ service: "route53-recovery-control-config" }),
  ),
);

const adapter = switchCase(
  isAwsNonFips,
  () => () => set("region", "us-west-2"),
  () => () => identity,
);

export const route53RecoveryControlConfig = client({
  service: "route53-recovery-control-config",
  model,
  endpointForRegion,
  signingRegion: globalRegionOf,
  adapter,
});
