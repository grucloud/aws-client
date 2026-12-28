import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { kinesisAnalyticsV2 as namedKinesisAnalyticsV2 } from "./kinesis-analytics-v2.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const kinesisAnalyticsV2 = byName({
  factory: namedKinesisAnalyticsV2,
  actions,
});
