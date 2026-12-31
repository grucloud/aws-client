import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { pipe, tap, get, some, eq } from "riocuru";
import {
  iam,
  CreateUser,
  DeleteUser,
  ListUsers,
} from "@grucloud/aws-client-iam";
import { emulator } from "../../../test/emulator.js";

const send = emulator(iam);
const UserName = `client-${randomUUID()}`;

test("IAM creates, lists and deletes a user", (testContext) =>
  pipe(
    CreateUser,
    (action) => send(action, { UserName }),
    tap(() => testContext.after(() => send(DeleteUser, { UserName }))),
    get("User.UserName"),
    eq(UserName),
    assert.ok,
    () => ListUsers,
    send,
    get("Users"),
    some(eq(get("UserName"), UserName)),
    assert.ok,
  ));
