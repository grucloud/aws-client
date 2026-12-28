import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { cognitoIdentityProvider as namedCognitoIdentityProvider } from "./cognito-identity-provider.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const cognitoIdentityProvider = byName({
  factory: namedCognitoIdentityProvider,
  actions,
});
