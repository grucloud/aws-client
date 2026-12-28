import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const deviceFarm = client({
  service: "device-farm",
  model,
  signingName: "devicefarm",
});
