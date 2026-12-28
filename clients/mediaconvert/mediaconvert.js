import { client, endpointFor } from "@grucloud/aws-client-core";
import { and, eq, get, not, switchCase } from "riocuru";
import { model } from "./operations.js";
export * from "./operations.js";

const isCnNorthwestPlain = and(
  eq(get("region"), "cn-northwest-1"),
  not(get("useFipsEndpoint")),
  not(get("useDualstackEndpoint")),
);

export const mediaconvert = client({
  service: "mediaconvert",
  model,
  endpointForRegion: switchCase(
    isCnNorthwestPlain,
    () =>
      new URL("https://subscribe.mediaconvert.cn-northwest-1.amazonaws.com.cn"),
    endpointFor({ service: "mediaconvert", isGovFips: true }),
  ),
});
