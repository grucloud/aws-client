import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { eq, get, pipe, some, tap } from "riocuru";
import {
  apiGateway,
  CreateRestApi,
  DeleteRestApi,
  GetResources,
  GetRestApi,
} from "@grucloud/aws-client-api-gateway";
import { emulator } from "../../../test/emulator.js";

const send = emulator(apiGateway);

const name = "client-" + randomUUID();

test("API Gateway creates an API, and lists its resources", (testContext) =>
  pipe(
    CreateRestApi,
    (action) => send(action, { name }),
    get("id"),
    tap((restApiId) =>
      testContext.after(() => send(DeleteRestApi, { restApiId })),
    ),
    (restApiId) => send(GetResources, { restApiId }),
    get("items"),
    some(eq(get("path"), "/")),
    assert.ok,
  ));

test("API Gateway gives the name of an error", () =>
  assert.rejects(send(GetRestApi, { restApiId: "missing" }), {
    name: "NotFoundException",
  }));
