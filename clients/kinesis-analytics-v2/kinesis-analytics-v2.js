import { client } from "@grucloud/aws-client-core";
import { model } from "./operations.js";
export * from "./operations.js";

export const kinesisAnalyticsV2 = client({
  service: "kinesis-analytics-v2",
  model,
  signingName: "kinesisanalytics",
});
