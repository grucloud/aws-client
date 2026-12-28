import { eq, find, get, pipe, when } from "riocuru";

const suffix = "amazonaws.com";

// dualstackSuffix is for IPv4 and IPv6. The global region is the one which serves and signs the global services.
const partitions = [
  {
    prefix: "cn-",
    dualstackSuffix: "api.amazonwebservices.com.cn",
    suffix: "amazonaws.com.cn",
    globalRegion: "cn-north-1",
  },
  {
    prefix: "us-gov-",
    dualstackSuffix: "api.aws",
    suffix,
    globalRegion: "us-gov-west-1",
  },
  {
    prefix: "eusc-",
    dualstackSuffix: "api.amazonwebservices.eu",
    suffix: "amazonaws.eu",
    globalRegion: "eusc-de-east-1",
  },
  {
    prefix: "us-iso-",
    dualstackSuffix: "api.aws.ic.gov",
    suffix: "c2s.ic.gov",
    globalRegion: "us-iso-east-1",
  },
  {
    prefix: "us-isob-",
    dualstackSuffix: "api.aws.scloud",
    suffix: "sc2s.sgov.gov",
    globalRegion: "us-isob-east-1",
  },
  {
    prefix: "eu-isoe-",
    dualstackSuffix: "api.cloud-aws.adc-e.uk",
    suffix: "cloud.adc-e.uk",
    globalRegion: "eu-isoe-west-1",
  },
  {
    prefix: "us-isof-",
    dualstackSuffix: "api.aws.hci.ic.gov",
    suffix: "csp.hci.ic.gov",
    globalRegion: "us-isof-south-1",
  },
  { prefix: "", dualstackSuffix: "api.aws", suffix, globalRegion: "us-east-1" },
];

export const partition = (region) =>
  pipe(
    partitions,
    find(({ prefix }) => region.startsWith(prefix)),
  );

// The region which serves and signs the global services, except IAM in China
export const globalRegionOf = pipe(
  partition,
  get("globalRegion"),
  when(eq("cn-north-1"), "cn-northwest-1"),
);
