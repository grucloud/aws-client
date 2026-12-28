import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { cognitoIdentity as namedCognitoIdentity } from "./cognito-identity.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const cognitoIdentity = byName({
  factory: namedCognitoIdentity,
  actions,
});
