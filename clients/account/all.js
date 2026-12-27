import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { account as namedAccount } from "./account.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const account = byName({ factory: namedAccount, actions });
