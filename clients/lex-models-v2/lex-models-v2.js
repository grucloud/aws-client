import { client, endpointFor } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const lexModelsV2 = client({
  service: "lex-models-v2",
  model,
  signingName: "lex",
  endpointForRegion: endpointFor({ service: "models-v2-lex" }),
});
