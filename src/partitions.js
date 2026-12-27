import { pipe, find } from "riocuru";

const suffix = "amazonaws.com";

// The global region is the one which serves and signs the global services.
const partitions = [
  { prefix: "cn-", suffix: "amazonaws.com.cn", globalRegion: "cn-north-1" },
  { prefix: "us-gov-", suffix, globalRegion: "us-gov-west-1" },
  { prefix: "eusc-", suffix: "amazonaws.eu", globalRegion: "eusc-de-east-1" },
  { prefix: "us-iso-", suffix: "c2s.ic.gov", globalRegion: "us-iso-east-1" },
  {
    prefix: "us-isob-",
    suffix: "sc2s.sgov.gov",
    globalRegion: "us-isob-east-1",
  },
  {
    prefix: "eu-isoe-",
    suffix: "cloud.adc-e.uk",
    globalRegion: "eu-isoe-west-1",
  },
  {
    prefix: "us-isof-",
    suffix: "csp.hci.ic.gov",
    globalRegion: "us-isof-south-1",
  },
  { prefix: "", suffix, globalRegion: "us-east-1" },
];

export const partition = (region) =>
  pipe(
    partitions,
    find(({ prefix }) => region.startsWith(prefix)),
  );
