import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { eq, get, pipe, tap } from "riocuru";
import {
  apigatewayv2,
  CreateApi,
  DeleteApi,
  GetApi,
} from "@grucloud/aws-client-apigatewayv2";
import { emulator } from "../../../test/emulator.js";

const send = emulator(apigatewayv2);

const Name = "client-" + randomUUID();

test("API Gateway V2 creates and reads an API", (testContext) =>
  pipe(
    CreateApi,
    (action) => send(action, { Name, ProtocolType: "HTTP" }),
    get("ApiId"),
    tap((ApiId) => testContext.after(() => send(DeleteApi, { ApiId }))),
    (ApiId) => send(GetApi, { ApiId }),
    eq(get("Name"), Name),
    assert.ok,
  ));

test("API Gateway V2 gives the name of an error", () =>
  assert.rejects(send(GetApi, { ApiId: "missing" }), {
    name: "NotFoundException",
  }));
