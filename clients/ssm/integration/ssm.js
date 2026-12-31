import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { eq, get, pipe, tap } from "riocuru";
import {
  DeleteParameter,
  GetParameter,
  PutParameter,
  ssm,
} from "@grucloud/aws-client-ssm";
import { emulator } from "../../../test/emulator.js";

const send = emulator(ssm);

const Name = `/client/${randomUUID()}`;

test("SSM puts and reads a parameter", (testContext) =>
  pipe(
    PutParameter,
    tap(() => testContext.after(() => send(DeleteParameter, { Name }))),
    (action) => send(action, { Name, Type: "String", Value: "one" }),
    () => send(GetParameter, { Name }),
    eq(get("Parameter.Value"), "one"),
    assert.ok,
  ));

test("SSM gives the name of an error", () =>
  assert.rejects(send(GetParameter, { Name: "missing" }), {
    name: "ParameterNotFound",
  }));
