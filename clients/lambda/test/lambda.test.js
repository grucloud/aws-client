import assert from "node:assert/strict";
import test from "node:test";
import { callProp, forEach, get, pipe } from "riocuru";
import {
  DeleteFunction,
  GetFunction,
  Invoke,
  lambda,
} from "@grucloud/aws-client-lambda";
import { Lambda } from "@grucloud/aws-client-lambda/v3";
import { config, expect } from "../../../test/mock.js";

const client = ({ body, ...options }) =>
  lambda({
    ...config,
    fetch: () => Promise.resolve(new Response(body, options)),
  });

const input = { FunctionName: "f" };

test("Lambda refuses a path without the name of the function", () =>
  pipe(
    [undefined, "", ".", ".."],
    forEach((FunctionName) =>
      assert.rejects(lambda(config)(DeleteFunction, { FunctionName }), {
        name: "TypeError",
        message: "Expected a value for FunctionName",
      }),
    ),
  ));

test("Lambda reads the payload as bytes, next to the headers and the status", () =>
  pipe(
    {
      body: "ok",
      headers: {
        "x-amz-function-error": "Unhandled",
        "x-amzn-requestid": "id",
      },
    },
    client,
    (send) => send(Invoke, input),
    expect({
      Payload: Uint8Array.of(111, 107),
      FunctionError: "Unhandled",
      StatusCode: 200,
      $metadata: { httpStatusCode: 200, requestId: "id" },
    }),
  ));

const failure = {
  status: 404,
  headers: { "x-amzn-errortype": "ResourceNotFoundException" },
  body: '{"Type":"User","Message":"Function not found: f"}',
};

test("Lambda explains the failure of an invocation", () =>
  assert.rejects(client(failure)(Invoke, input), {
    name: "ResourceNotFoundException",
    message: "Function not found: f",
    Type: "User",
  }));

test("Lambda explains an answer which is not JSON", () =>
  assert.rejects(client({ status: 502, body: "<html>" })(Invoke, input), {
    name: "SyntaxError",
    message: /^Unexpected token.*is not valid JSON/,
    $metadata: { httpStatusCode: 502, requestId: undefined },
  }));

test("Lambda reads an answer without content", () =>
  pipe(
    { status: 200, body: "" },
    client,
    (send) => send(GetFunction, input),
    expect({ $metadata: { httpStatusCode: 200, requestId: undefined } }),
  ));

test("Lambda v3 gives the payload as text too", () =>
  pipe(
    { ...config, fetch: () => Promise.resolve(new Response("ok")) },
    (options) => new Lambda(options),
    callProp("invoke", input),
    get("Payload"),
    callProp("transformToString"),
    expect("ok"),
  ));
