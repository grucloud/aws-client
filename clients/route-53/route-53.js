import { client, partition, suffixOf } from "@grucloud/aws-client-core";
import {
  all,
  and,
  assign,
  callProp,
  eq,
  get,
  isIn,
  isString,
  map,
  pick,
  pipe,
  switchCase,
  when,
} from "riocuru";
import { model } from "./operations.js";
export * from "./operations.js";

// Route 53 is global: one region serves and signs all the regions of a partition.
const signingRegion = pipe(
  partition,
  get("globalRegion"),
  when(eq("cn-north-1"), "cn-northwest-1"),
);

const isCommercial = eq(get("region"), "us-east-1");

// The other partitions have no "global" in the name of the host.
const hasGlobalName = pipe(
  get("region"),
  isIn(["us-east-1", "cn-northwest-1", "eusc-de-east-1"]),
);

// What precedes the suffix of the partition. In GovCloud, FIPS has no endpoint of its own.
const nameOf = pipe(
  assign({ region: pipe(get("region"), signingRegion) }),
  switchCase(
    eq(get("region"), "us-gov-west-1"),
    "route53.us-gov",
    and(get("useFipsEndpoint"), get("useDualstackEndpoint"), isCommercial),
    "route53-fips.global",
    get("useFipsEndpoint"),
    "route53-fips",
    and(get("useDualstackEndpoint"), hasGlobalName),
    "route53.global",
    "route53",
  ),
);

const endpointForRegion = pipe(
  all({ name: nameOf, suffix: suffixOf }),
  ({ name, suffix }) => `https://${name}.${suffix}`,
);

// "/hostedzone/Z1" => "Z1": Route 53 answers with a prefix that its paths do not have.
const withoutPrefix = when(
  isString,
  callProp("replace", /^\/(hostedzone|change|delegationset)\//, ""),
);

const normalizeIds = (names) => (value) => ({
  ...value,
  ...pipe(value, pick(names), map(withoutPrefix)),
});

const normalizeChange = when(
  get("ResourceRecordSet.AliasTarget"),
  assign({
    ResourceRecordSet: ({ ResourceRecordSet }) => ({
      ...ResourceRecordSet,
      AliasTarget: normalizeIds(["HostedZoneId"])(
        ResourceRecordSet.AliasTarget,
      ),
    }),
  }),
);

const normalizeChanges = when(
  pipe(get("ChangeBatch.Changes"), Array.isArray),
  assign({
    ChangeBatch: ({ ChangeBatch }) => ({
      ...ChangeBatch,
      Changes: ChangeBatch.Changes.map(normalizeChange),
    }),
  }),
);

const adapter = () => () =>
  assign({
    input: pipe(
      get("input"),
      normalizeIds(["DelegationSetId", "HostedZoneId", "Id"]),
      normalizeChanges,
    ),
  });

export const route53 = client({
  service: "route-53",
  signingName: "route53",
  model,
  endpointForRegion,
  signingRegion,
  adapter,
});
