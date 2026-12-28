import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { ssmContacts as namedSSMContacts } from "./ssm-contacts.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const ssmContacts = byName({ factory: namedSSMContacts, actions });
