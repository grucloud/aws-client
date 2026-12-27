import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { setTimeout as wait } from "node:timers/promises";
import { eq, get, pipe, tap, unless } from "riocuru";
import {
  CreateTable,
  DeleteTable,
  DescribeTable,
  dynamodb,
  GetItem,
  PutItem,
} from "@grucloud/aws-client-dynamodb";
import { emulator } from "../../../test/emulator.js";
import { expect } from "../../../test/mock.js";

const send = emulator(dynamodb);

const TableName = "client-" + randomUUID();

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
const waitUntilActive = () =>
  pipe(
    DescribeTable,
    (action) => send(action, { TableName }),
    unless(eq(get("Table.TableStatus"), "ACTIVE"), () =>
      pipe(100, wait, waitUntilActive),
    ),
  );

test("DynamoDB creates a table, writes and reads an item", (testContext) =>
  pipe(
    CreateTable,
    (action) => send(action, { TableName, ...definition }),
    tap(() => testContext.after(() => send(DeleteTable, { TableName }))),
    waitUntilActive,
    () => send(PutItem, { TableName, Item }),
    () => send(GetItem, { TableName, Key: { id: Item.id } }),
    get("Item"),
    expect(Item),
  ));

test("DynamoDB gives the name of an error", () =>
  assert.rejects(send(DeleteTable, { TableName: "missing" }), {
    name: "ResourceNotFoundException",
  }));
