import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const resourceExplorer2 = client({
  service: "resource-explorer-2",
  model,
});
