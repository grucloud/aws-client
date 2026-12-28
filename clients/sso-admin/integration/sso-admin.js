import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  ssoAdmin,
  ListApplicationProviders,
} from "@grucloud/aws-client-sso-admin";
import { emulator } from "../../../test/emulator.js";

const send = emulator(ssoAdmin);

test("SSO Admin ListApplicationProviders returns a list", () =>
  pipe(
    ListApplicationProviders,
    send,
    get("ApplicationProviders"),
    Array.isArray,
    assert.ok,
  ));
