import test from "node:test";
import * as sdk from "@aws-sdk/client-cognito-identity";
import { cognitoIdentity } from "@grucloud/aws-client-cognito-identity";
import * as v3 from "@grucloud/aws-client-cognito-identity/v3";
import * as bindings from "../operations.js";
import { byName, toModel } from "../../../test/model.js";
import {
  compareErrors,
  compareOperations,
  compareRegions,
} from "../../../test/sdk.js";
import {
  asClient,
  compareDefaults,
  compareExceptions,
} from "../../../test/v3.js";

const model = toModel(bindings);

const options = {
  client: byName(bindings)(cognitoIdentity),
  sdk,
  name: "CognitoIdentityClient",
};

test("CognitoIdentity sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...options, model }));

test("CognitoIdentity uses the endpoints of the AWS SDK in every partition", () =>
  compareRegions({ ...options, action: "ListIdentityPools", isJson: true }));

test("CognitoIdentity gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...options,
    model,
    action: "ListIdentityPools",
    format: "json",
  }));

const v3Options = {
  ...options,
  v3,
  client: asClient({ v3, name: options.name }),
};

test("CognitoIdentity v3 sends and decodes every operation as the AWS SDK does", () =>
  compareOperations({ ...v3Options, model }));

test("CognitoIdentity v3 has the exceptions of the AWS SDK", () =>
  compareExceptions(v3Options));

test("CognitoIdentity v3 fills the same missing fields as the AWS SDK", () =>
  compareDefaults({ ...v3Options, model }));

test("CognitoIdentity v3 gives the errors of the AWS SDK for every code", () =>
  compareErrors({
    ...v3Options,
    model,
    action: "ListIdentityPools",
    format: "json",
  }));
