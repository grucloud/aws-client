import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { cloudwatchLogs as namedCloudWatchLogs } from "./cloudwatch-logs.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const cloudwatchLogs = byName({ factory: namedCloudWatchLogs, actions });
