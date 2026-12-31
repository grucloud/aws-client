import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { eq, forEach, get, map, pipe, pluck, tap, unless } from "riocuru";
import {
  CreateTable,
  DeleteTable,
  DescribeTable,
  dynamodb,
  GetItem,
  PutItem,
  SearchVectors,
} from "@grucloud/aws-client-dynamodb";
import { DynamoDBDocument } from "@grucloud/aws-client-dynamodb/document";
import { DynamoDBClient } from "@grucloud/aws-client-dynamodb/v3";
import { emulator, emulatorClient } from "../../../test/emulator.js";
import { expect } from "../../../test/mock.js";

const send = emulator(dynamodb);

const TableName = `client-${randomUUID()}`;

const Item = {
  id: { S: "1" },
  file: { B: Uint8Array.of(1, 2) },
  nested: { M: { list: { L: [{ N: "1" }, { BOOL: true }] } } },
};

const definition = {
  AttributeDefinitions: [{ AttributeName: "id", AttributeType: "S" }],
  KeySchema: [{ AttributeName: "id", KeyType: "HASH" }],
  BillingMode: "PAY_PER_REQUEST",
};

// The timeout of the test stops it.
const waitUntilActive = (TableName) => () =>
  pipe(
    DescribeTable,
    (action) => send(action, { TableName }),
    unless(eq(get("Table.TableStatus"), "ACTIVE"), () =>
      pipe(100, wait, waitUntilActive(TableName)),
    ),
  );

test("DynamoDB creates a table, writes and reads an item", (testContext) =>
  pipe(
    CreateTable,
    (action) => send(action, { TableName, ...definition }),
    tap(() => testContext.after(() => send(DeleteTable, { TableName }))),
    waitUntilActive(TableName),
    () => send(PutItem, { TableName, Item }),
    () => send(GetItem, { TableName, Key: { id: Item.id } }),
    get("Item"),
    expect(Item),
  ));

test("DynamoDB gives the name of an error", () =>
  assert.rejects(send(DeleteTable, { TableName: "missing" }), {
    name: "ResourceNotFoundException",
  }));

const vectorTable = {
  ...definition,
  TableName: `${TableName}-vectors`,
  VectorIndexes: [
    {
      IndexName: "by-vector",
      VectorAttribute: { AttributeName: "vector" },
      Dimensions: 2,
      DistanceFunction: "COSINE",
      Projection: { ProjectionType: "ALL" },
    },
  ],
};

const vectorOf = map((value) => ({ N: String(value) }));

const VECTORS = { right: [1, 0], up: [0, 1], left: [-1, 0] };

const putVector = ([id, vector]) =>
  send(PutItem, {
    TableName: vectorTable.TableName,
    Item: { id: { S: id }, vector: { L: vectorOf(vector) } },
  });

const search = () =>
  send(SearchVectors, {
    TableName: vectorTable.TableName,
    IndexName: "by-vector",
    SearchVector: vectorOf([1, 0.2]),
    TopK: 2,
  });

const createVectorTable = () => send(CreateTable, vectorTable);

const deleteVectorTable = () =>
  send(DeleteTable, { TableName: vectorTable.TableName });

test("DynamoDB searches the closest vectors", (testContext) =>
  pipe(
    {},
    createVectorTable,
    tap(() => testContext.after(deleteVectorTable)),
    waitUntilActive(vectorTable.TableName),
    () => Object.entries(VECTORS),
    forEach(putVector),
    search,
    get("SearchResults"),
    pluck("Item.id.S"),
    expect(["right", "up"]),
  ));

const documents = DynamoDBDocument.from(emulatorClient(DynamoDBClient));

const documentTable = { TableName: `${TableName}-documents` };

const createDocumentTable = () =>
  send(CreateTable, { ...definition, ...documentTable });

const deleteDocumentTable = () => send(DeleteTable, documentTable);

const user = { id: "1", tags: new Set(["a"]), scores: [1, 2.5], none: null };

const putUser = () => documents.put({ ...documentTable, Item: user });

const updateUser = () =>
  documents.update({
    ...documentTable,
    Key: { id: "1" },
    UpdateExpression: "SET active = :active",
    ExpressionAttributeValues: { ":active": true },
  });

const queryUsers = () =>
  documents.query({
    ...documentTable,
    KeyConditionExpression: "id = :id",
    ExpressionAttributeValues: { ":id": "1" },
  });

test("The document client keeps the values of JavaScript", (testContext) =>
  pipe(
    {},
    createDocumentTable,
    tap(() => testContext.after(deleteDocumentTable)),
    waitUntilActive(documentTable.TableName),
    putUser,
    updateUser,
    queryUsers,
    get("Items"),
    expect([{ ...user, active: true }]),
  ));
