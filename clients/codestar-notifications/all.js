import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { codestarNotifications as namedCodestarNotifications } from "./codestar-notifications.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const codestarNotifications = byName({
  factory: namedCodestarNotifications,
  actions,
});
