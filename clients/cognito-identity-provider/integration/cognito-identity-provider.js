import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  cognitoIdentityProvider,
  ListUserPools,
} from "@grucloud/aws-client-cognito-identity-provider";
import { emulator } from "../../../test/emulator.js";

const send = emulator(cognitoIdentityProvider);

test("CognitoIdentityProvider ListUserPools returns a list", () =>
  pipe(
    ListUserPools,
    (action) => send(action, { MaxResults: 10 }),
    get("UserPools"),
    Array.isArray,
    assert.ok,
  ));
