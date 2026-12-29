import assert from "node:assert/strict";
import test from "node:test";
import { pipe, tap } from "riocuru";
import {
  apigatewaymanagementapi,
  PostToConnection,
} from "@grucloud/aws-client-apigatewaymanagementapi";
import { config } from "../../../test/mock.js";

const data = Uint8Array.of(0, 255, 128);

const send = apigatewaymanagementapi({
  ...config,
  endpoint: "https://api.example.org/prod",
  fetch: (...[url, request]) =>
    pipe(
      request,
      tap(({ headers, body }) => {
        assert.equal(url.pathname, "/prod/@connections/abc%2B%2F%3D");
        assert.match(
          headers.authorization,
          /eu-west-1\/execute-api\/aws4_request/,
        );
        assert.deepEqual(body, data);
      }),
      () => new Response(null),
    ),
});

test("PostToConnection preserves the stage, encodes the ID and sends raw bytes", () =>
  send(PostToConnection, { ConnectionId: "abc+/=", Data: data }));
