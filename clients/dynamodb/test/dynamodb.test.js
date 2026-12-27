import assert from "node:assert/strict";
import test from "node:test";
import { get, pipe, tap } from "riocuru";
import {
  dynamodb,
  GetItem,
  PutItem,
  SearchVectors,
  TransactWriteItems,
} from "@grucloud/aws-client-dynamodb";
import { config, expect } from "../../../test/mock.js";

// A value which contains other values, at several levels
const values = (binary) => ({
  name: { S: "x" },
  file: { B: binary },
  nested: {
    M: { list: { L: [{ N: "1" }, { M: { files: { BS: [binary] } } }] } },
  },
});

const decoded = values(Uint8Array.of(1, 2));
const encoded = values("AQI=");

const client = ({ status, content, check = () => undefined }) =>
  dynamodb({
    ...config,
    fetch: (...[, request]) =>
      pipe(request, tap(check), () => Response.json(content, { status })),
  });

const checkItem = pipe(
  get("body"),
  JSON.parse,
  expect({ TableName: "t", Item: encoded }),
);

test("DynamoDB encodes the bytes of an item at any depth", () =>
  pipe({ content: {}, check: checkItem }, client, (send) =>
    send(PutItem, { TableName: "t", Item: decoded }),
  ));

test("DynamoDB decodes the bytes of an item at any depth", () =>
  pipe(
    { content: { Item: encoded } },
    client,
    (send) => send(GetItem, { TableName: "t", Key: {} }),
    get("Item"),
    expect(decoded),
  ));

const cancelled = {
  __type: "com.amazonaws.dynamodb.v20120810#TransactionCanceledException",
  Message: "cancelled",
  CancellationReasons: [{ Code: "ConditionalCheckFailed", Item: encoded }],
};

test("DynamoDB decodes the items of an error", () =>
  assert.rejects(
    client({ status: 400, content: cancelled })(TransactWriteItems, {}),
    {
      name: "TransactionCanceledException",
      message: "cancelled",
      CancellationReasons: [{ Code: "ConditionalCheckFailed", Item: decoded }],
    },
  ));

test("DynamoDB tells which value is missing", () =>
  assert.rejects(
    dynamodb(config)(PutItem, { Item: { a: { L: [undefined] } } }),
    { name: "TypeError", message: /^Expected a value for Item/ },
  ));

// An error with the URL of the request
const refuse = ({ href }) =>
  Response.json({ __type: "Refused", message: href }, { status: 400 });

const searchAt = (options) =>
  pipe({ ...config, ...options, fetch: refuse }, dynamodb, (client) =>
    client(SearchVectors, { TableName: "table" }),
  );

test("SearchVectors has its own endpoint", () =>
  assert.rejects(searchAt({}), {
    message: "https://search-dynamodb.eu-west-1.amazonaws.com/",
  }));

test("SearchVectors uses the endpoint of the client", () =>
  assert.rejects(searchAt({ endpoint: "http://localhost:8000" }), {
    message: "http://localhost:8000/",
  }));
