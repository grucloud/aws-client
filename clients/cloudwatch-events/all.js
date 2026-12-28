import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { cloudwatchEvents as namedCloudWatchEvents } from "./cloudwatch-events.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const cloudwatchEvents = byName({
  factory: namedCloudWatchEvents,
  actions,
});
