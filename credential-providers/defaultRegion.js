import { get, pipe } from "riocuru";
import { loadConfig } from "@grucloud/node-config-provider";
import { firstOf } from "./firstOf.js";

// The region without the one of the options, nor of the client
export const defaultRegion = pipe(
  firstOf([
    get("options.clientConfig.profile"),
    get("options.callerClientConfig.profile"),
  ]),
  (profile) =>
    loadConfig(
      {
        environmentVariableSelector: get("AWS_REGION"),
        configFileSelector: get("region"),
        default: "",
      },
      { profile, preferredFile: "credentials" },
    )(),
);
