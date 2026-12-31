import assert from "node:assert/strict";
import { describe, test } from "node:test";
import { callProp, forEach, get, pipe } from "riocuru";
import { client } from "@grucloud/aws-client-core";
import { config, expect } from "../../test/mock.js";

const shape = {
  Name: 0,
  Json: "json",
  Count: 1,
  Enabled: 2,
  Date: 3,
  "Data:data": 4,
  IsoDate: 5,
  Items: [{ Name: 0 }],
  Tags: ["key", "value", 0],
};

const model = {
  version: "2021-02-01",
  operations: { Put: [shape, shape, "/v1/put"] },
};

const create = client({ service: "test", model });

const send = (fetch) => create({ ...config, fetch });

const answer = (...params) => send(() => new Response(...params))("Put");

const date = new Date("2026-01-02T03:04:05.678Z");

const values = {
  Name: "é",
  Count: 0,
  Enabled: false,
  Date: date,
  Data: Uint8Array.of(1, 2, 255),
  IsoDate: date,
  Items: [{ Name: "a" }, { Name: "b" }],
  Tags: { a: "b" },
};

const wire = {
  Name: "é",
  Count: 0,
  Enabled: false,
  Date: 1767323045.678,
  data: "AQL/",
  IsoDate: "2026-01-02T03:04:05.678Z",
  Items: [{ Name: "a" }, { Name: "b" }],
  Tags: { a: "b" },
};

const requestId = { "x-amzn-requestid": "id" };

const toRequest = (...[{ pathname }, { headers, body }]) => ({
  pathname,
  contentType: headers["content-type"],
  body: JSON.parse(body),
});

// Sends the input, expects this body, and answers this content
const exchange = ({ input, body, content, headers }) =>
  send(
    pipe(
      toRequest,
      expect({ pathname: "/v1/put", contentType: "application/json", body }),
      () => new Response(JSON.stringify(content), { headers }),
    ),
  )("Put", input);

const refused = [
  [{ Items: "a" }, "Expected a list for Items"],
  [{ Items: [null] }, "Expected a value for Items.1"],
  [{ Items: [{}, "a", null] }, "Expected a value for Items.3"],
  [{ Date: "2026" }, "Expected a valid Date for Date"],
  [{ IsoDate: "2026" }, "Expected a valid Date for IsoDate"],
  [{ Data: 1 }, "Expected a string or binary data for Data"],
  [null, "Expected a value for the input"],
];

const errors = [
  {
    body: '{"message":"no"}',
    headers: { "x-amzn-errortype": "AccessDeniedException:http://a.com/" },
    error: { name: "AccessDeniedException", message: "no" },
  },
  {
    body: '{"__type":"com.amazonaws.test#TooManyRequestsException","Message":"slow"}',
    error: { name: "TooManyRequestsException", message: "slow" },
  },
  {
    body: '{"code":"ValidationException"}',
    error: { name: "ValidationException", message: "HTTP 400" },
  },
  { body: "", error: { name: "ServiceError", message: "HTTP 400" } },
  { body: "null", error: { name: "ServiceError", message: "HTTP 400" } },
  {
    body: "<html>",
    error: {
      name: "SyntaxError",
      $metadata: { httpStatusCode: 400, requestId: undefined },
    },
  },
];

const NOT_FINITE = { NaN, Infinity, "-Infinity": -Infinity };

describe("REST-JSON", () => {
  test("sends and decodes every type", () =>
    pipe(
      { input: values, body: wire, content: wire, headers: requestId },
      exchange,
      expect({
        ...values,
        $metadata: { httpStatusCode: 200, requestId: "id" },
      }),
    ));

  test("serializes JSON media strings once and parses them on demand", () =>
    pipe(
      {
        input: { Json: { enabled: true } },
        body: { Json: '{"enabled":true}' },
        content: { Json: '{"enabled":true}' },
      },
      exchange,
      get("Json"),
      callProp("deserializeJSON"),
      expect({ enabled: true }),
    ));

  test("invalid JSON media strings remain readable until parsed", () =>
    pipe(
      {
        input: { Json: "plain" },
        body: { Json: "plain" },
        content: { Json: "invalid" },
      },
      exchange,
      get("Json"),
      (value) => {
        assert.equal(String(value), "invalid");
        assert.throws(value.deserializeJSON, SyntaxError);
      },
    ));

  test("leaves out the fields without a value", () =>
    pipe(
      {
        input: { Name: "a", Count: null, Unknown: 1 },
        body: { Name: "a" },
        content: { Name: null },
      },
      exchange,
      expect({ $metadata: { httpStatusCode: 200, requestId: undefined } }),
    ));

  test("numbers which JSON does not have are sent as text", () =>
    pipe(
      NOT_FINITE,
      Object.entries,
      forEach(([text, Count]) =>
        pipe(
          { input: { Count }, body: { Count: text }, content: { Count: text } },
          exchange,
          get("Count"),
          expect(Count),
        ),
      ),
    ));

  test("leaves out the entries of a map without a value", () =>
    pipe(
      {
        input: { Tags: { a: undefined, b: null, c: "", d: "e" } },
        body: { Tags: { c: "", d: "e" } },
        content: { Tags: { a: null } },
      },
      exchange,
      get("Tags"),
      expect({ a: null }),
    ));

  test("an empty answer has no field", () =>
    pipe("", answer, get("$metadata.httpStatusCode"), expect(200)));

  test("refuses invalid input before any request", () =>
    pipe(
      refused,
      forEach(([input, message]) =>
        assert.rejects(
          send(() => assert.fail("unexpected request"))("Put", input),
          { name: "TypeError", message },
        ),
      ),
    ));

  test("the errors have the code and the message of AWS", () =>
    pipe(
      errors,
      forEach(({ body, headers, error }) =>
        assert.rejects(answer(body, { status: 400, headers }), error),
      ),
    ));
});
