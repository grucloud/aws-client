import { client, endpointFor } from "@grucloud/aws-client-core";
import { get, switchCase } from "riocuru";
import { model } from "./operations.js";
export * from "./operations.js";

export const ecr = client({
  service: "ecr",
  model,
  endpointForRegion: switchCase(
    get("useDualstackEndpoint"),
    endpointFor({ service: "ecr" }),
    endpointFor({ service: "api.ecr" }),
  ),
});
