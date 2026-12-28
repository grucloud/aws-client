import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  cognitoIdentity,
  ListIdentityPools,
} from "@grucloud/aws-client-cognito-identity";
import { emulator } from "../../../test/emulator.js";

const send = emulator(cognitoIdentity);

test("CognitoIdentity ListIdentityPools returns a list", () =>
  pipe(
    ListIdentityPools,
    (action) => send(action, { MaxResults: 10 }),
    get("IdentityPools"),
    Array.isArray,
    assert.ok,
  ));
