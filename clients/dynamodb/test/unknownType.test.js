import "../../../test/fakeAwsEnv.js";
import assert from "node:assert/strict";
import { test } from "node:test";
import { all, assign, callProp, forEach, get, map, pipe } from "riocuru";
import * as sdk from "@aws-sdk/client-dynamodb";
import * as ours from "@grucloud/aws-client-dynamodb/v3";
import { createHandler, send } from "../../../test/answer.js";
import { config } from "../../../test/mock.js";

// AWS may add a type to the values: nothing is lost when an item is read, then written.

const FUTURE = { data: { FutureType: "raw" } };

const ITEMS = [
  FUTURE,
  { data: { FutureType: { a: [1] } } },
  { data: { FutureType: null } },
  { data: { S: "a", FutureType: 1 } },
  { data: { L: [{ FutureType: 1 }, { S: "a" }] } },
  { data: { M: { a: { FutureType: 1 }, b: { N: "1" } } } },
  { data: {} },
];

const createClient = ({ library, item, requests }) =>
  new library.DynamoDBClient({
    ...config,
    requestHandler: createHandler({
      requests,
      body: JSON.stringify({ Item: item }),
    }),
  });

const TABLE = { TableName: "table" };

const observe = pipe(
  assign({ requests: () => [] }),
  assign({ client: createClient }),
  assign({
    Item: ({ library, client }) =>
      pipe(
        { ...TABLE, Key: {} },
        (input) => new library.GetItemCommand(input),
        send(client),
        get("Item"),
      ),
  }),
  // Read by GetItem, then written by PutItem
  assign({
    put: ({ library, client, Item }) =>
      client.send(new library.PutItemCommand({ ...TABLE, Item })),
  }),
  all({
    Item: get("Item"),
    sent: pipe(
      get("requests.1.body"),
      Buffer.from,
      callProp("toString"),
      JSON.parse,
    ),
  }),
);

const compare = (item) =>
  pipe(
    [ours, sdk],
    map((library) => observe({ library, item })),
    ([actual, expected]) => assert.deepEqual(actual, expected),
  );

test("the unknown types are kept, as the AWS SDK does", () =>
  pipe(ITEMS, forEach(compare)));

test("the unknown types are given as they are", () =>
  pipe({ library: ours, item: FUTURE }, observe, ({ Item, sent }) =>
    assert.deepEqual([Item, sent.Item], [FUTURE, FUTURE]),
  ));
