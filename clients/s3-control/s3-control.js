import {
  all,
  and,
  assign,
  callProp,
  eq,
  get,
  not,
  pipe,
  set,
  switchCase,
  when,
} from "riocuru";
import { client, partition } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

const suffixOf = pipe(get("region"), partition, get("suffix"));
const dualstackSuffixOf = pipe(
  get("region"),
  partition,
  get("dualstackSuffix"),
);

const namesOf = all({
  suffix: suffixOf,
  dualstackSuffix: dualstackSuffixOf,
  region: get("region"),
  fips: switchCase(get("useFipsEndpoint"), "-fips", ""),
  dualstack: switchCase(get("useDualstackEndpoint"), ".dualstack", ""),
});

const endpointForRegion = pipe(
  namesOf,
  ({ fips, dualstack, region, suffix }) =>
    `https://s3-control${fips}${dualstack}.${region}.${suffix}`,
);

const isChina = pipe(get("region"), callProp("startsWith", "cn-"));

const check = switchCase(
  and(get("endpoint"), get("useDualstackEndpoint")),
  "Cannot set dual-stack in combination with a custom endpoint.",
  and(get("endpoint"), get("useFipsEndpoint")),
  "A custom endpoint cannot be combined with FIPS",
  and(get("useFipsEndpoint"), isChina),
  "Partition does not support FIPS",
  undefined,
);

const isDirectory = pipe(get("operation.directory"), eq("control"));

const isOutpost = and(get("input.OutpostId"), not(get("isEndpoint")));

const outpostSuffix = switchCase(
  get("useDualstackEndpoint"),
  dualstackSuffixOf,
  suffixOf,
);

const outpostUrl = pipe(
  all({
    fips: switchCase(get("useFipsEndpoint"), "-fips", ""),
    region: get("region"),
    suffix: outpostSuffix,
  }),
  ({ fips, region, suffix }) =>
    new URL(`https://s3-outposts${fips}.${region}.${suffix}`),
);

const directoryUrl = pipe(
  namesOf,
  ({ fips, region, suffix }) =>
    new URL(`https://s3express-control${fips}.${region}.${suffix}`),
);

const withAccountId = when(
  get("input.AccountId"),
  assign({
    url: ({ url, input }) =>
      new URL(url.href.replace("://", `://${input.AccountId}.`)),
  }),
);

const adapter = () => () =>
  switchCase(
    isDirectory,
    assign({
      service: () => "s3express",
      url: directoryUrl,
    }),
    isOutpost,
    assign({
      service: () => "s3-outposts",
      url: outpostUrl,
    }),
    withAccountId,
  );

export const s3Control = client({
  service: "s3-control",
  model,
  signingName: "s3",
  endpointForRegion,
  check,
  adapter,
});
