import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe } from "riocuru";
import {
  identitystore,
  ListIdentityStores,
} from "@grucloud/aws-client-identitystore";
import { emulator } from "../../../test/emulator.js";

const send = emulator(identitystore);

test("identitystore ListIdentityStores returns a list", () =>
  pipe(
    ListIdentityStores,
    send,
    get("IdentityStores"),
    Array.isArray,
    assert.ok,
  ));
