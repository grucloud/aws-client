import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { budgets as namedBudgets } from "./budgets.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const budgets = byName({ factory: namedBudgets, actions });
