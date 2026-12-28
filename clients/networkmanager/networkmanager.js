import {
  client,
  endpointFor,
  globalRegionOf,
  partition,
} from "@grucloud/aws-client-core";
import {
  assign,
  eq,
  get,
  includes,
  pipe,
  set,
  switchCase,
  when,
} from "riocuru";
import { model } from "./operations.js";
export * from "./operations.js";

const globalRegion = switchCase(
  pipe(partition, get("prefix"), eq("")),
  "us-west-2",
  globalRegionOf,
);

const isRegional = pipe(get("action"), includes("NetworkScope"));

const endpointForRegion = pipe(
  assign({ region: pipe(get("region"), globalRegion) }),
  when(eq(get("region"), "us-gov-west-1"), set("useFipsEndpoint", false)),
  endpointFor({ service: "networkmanager" }),
);

const adapter =
  ({ region }) =>
  () =>
    when(
      isRegional,
      assign({
        region: () => region,
        url: ({ url }) =>
          new URL(url.href.replace(globalRegion(region), region)),
      }),
    );

export const networkmanager = client({
  service: "networkmanager",
  model,
  endpointForRegion,
  signingRegion: globalRegion,
  adapter,
});
