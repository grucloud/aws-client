import "../../../test/fakeAwsEnv.js";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { describe, mock, test } from "node:test";
import {
  all,
  assign,
  callProp,
  flatMap,
  forEach,
  get,
  identity,
  keys,
  map,
  omit,
  pick,
  pipe,
  pluck,
  prepend,
  tap,
  tryCatch,
} from "riocuru";
import * as sdkClient from "@aws-sdk/client-dynamodb";
import * as sdkDocument from "@aws-sdk/lib-dynamodb";
import * as document from "@grucloud/aws-client-dynamodb/document";
import * as v3 from "@grucloud/aws-client-dynamodb/v3";
import { config, expect } from "../../../test/mock.js";

// The document client, compared with the one of @aws-sdk/lib-dynamodb

const { DynamoDBClient } = v3;

const ours = { ...document, DynamoDBClient };

const sdk = { ...sdkDocument, DynamoDBClient: sdkClient.DynamoDBClient };

const TableName = "table";

const key = { id: 1 };

const item = {
  id: "1",
  number: 2,
  nested: { list: [1, null] },
  set: new Set(["x"]),
  bytes: Uint8Array.of(1),
  dropped: undefined,
  method: () => 1,
};

const attributes = {
  id: { S: "1" },
  number: { N: "2" },
  nested: { M: { list: { L: [{ N: "1" }, { NULL: true }] } } },
  set: { SS: ["x"] },
  bytes: { B: "AQI=" },
  large: { N: "9007199254740993" },
};

const metrics = { ItemCollectionKey: attributes, SizeEstimateRangeGB: [1, 2] };

const statement = { Statement: "text", Parameters: [1, "a", null] };

const exported = {
  ExportDescription: {
    ExportTime: 1,
    FilterSpecification: { ExpressionAttributeValues: attributes },
  },
};

// The command, its input and the answer
const CALLS = [
  ["Get", { TableName, Key: key }, { Item: attributes }],
  ["Get", { TableName, Key: key }, {}],
  [
    "Put",
    {
      TableName,
      Item: item,
      Expected: {
        a: { Value: null },
        b: { AttributeValueList: [1, "2"], ComparisonOperator: "EQ" },
      },
    },
    { Attributes: attributes, ItemCollectionMetrics: metrics },
  ],
  [
    "Query",
    {
      TableName,
      KeyConditions: {
        id: { AttributeValueList: [1], ComparisonOperator: "EQ" },
      },
      ExpressionAttributeValues: { ":a": 1n, ":b": null },
      ExclusiveStartKey: key,
    },
    { Items: [attributes, attributes], LastEvaluatedKey: attributes },
  ],
  ["Put", { TableName, Item: new Map([["id", 1]]) }, {}],
  [
    "Put",
    { TableName, Item: { map: new Map([["id", new Map([["a", 1]])]]) } },
    {},
  ],
  ["Scan", { TableName, Limit: 1 }, { Items: [], Count: 0 }],
  [
    "Update",
    {
      TableName,
      Key: key,
      AttributeUpdates: { a: { Value: [1], Action: "PUT" } },
    },
    { Attributes: {} },
  ],
  ["Delete", { TableName, Key: key }, { Attributes: attributes }],
  [
    "BatchGet",
    { RequestItems: { [TableName]: { Keys: [key, key] } } },
    {
      Responses: { [TableName]: [attributes] },
      UnprocessedKeys: { [TableName]: { Keys: [attributes] } },
    },
  ],
  [
    "BatchWrite",
    {
      RequestItems: {
        [TableName]: [
          { PutRequest: { Item: item } },
          { DeleteRequest: { Key: key } },
        ],
      },
    },
    {
      UnprocessedItems: { [TableName]: [{ PutRequest: { Item: attributes } }] },
      ItemCollectionMetrics: { [TableName]: [metrics] },
    },
  ],
  [
    "TransactGet",
    { TransactItems: [{ Get: { TableName, Key: key } }] },
    { Responses: [{ Item: attributes }, {}] },
  ],
  [
    "TransactWrite",
    {
      ClientRequestToken: "token",
      TransactItems: [
        {
          Put: {
            TableName,
            Item: item,
            ExpressionAttributeValues: { ":a": "x" },
          },
        },
        { Delete: { TableName, Key: key } },
      ],
    },
    { ItemCollectionMetrics: { [TableName]: [metrics] } },
  ],
  ["ExecuteStatement", statement, { Items: [attributes] }],
  [
    "BatchExecuteStatement",
    { Statements: [statement] },
    {
      Responses: [
        { Item: attributes },
        { Error: { Code: "Code", Item: attributes } },
      ],
    },
  ],
  [
    "ExecuteTransaction",
    { ClientRequestToken: "token", TransactStatements: [statement] },
    { Responses: [{ Item: attributes }] },
  ],
  [
    "SearchVectors",
    { TableName, IndexName: "index", SearchVector: [0.5, 1], TopK: 1 },
    { SearchResults: [{ Item: attributes, Score: 1 }] },
  ],
  [
    "ExportTableToPointInTime",
    {
      TableArn: "arn",
      S3Bucket: "bucket",
      ClientToken: "token",
      FilterSpecification: { ExpressionAttributeValues: { ":a": 1 } },
    },
    exported,
  ],
  ["DescribeExport", { ExportArn: "arn" }, exported],
  // Refused before the request
  ["Put", { TableName, Item: { list: [undefined] } }, {}],
  ["Put", { TableName, Item: { date: new Date(0) } }, {}],
  // The item of an error is not converted.
  [
    "Get",
    { TableName, Key: key },
    {
      __type: "com.amazonaws#ConditionalCheckFailedException",
      message: "reason",
      Item: attributes,
    },
    400,
  ],
];

const toResponse = ({ content, status = 200 }) => ({
  response: {
    statusCode: status,
    headers: {},
    body: Readable.from([JSON.stringify(content)]),
  },
});

const readBody = pipe(
  get("body"),
  (body) => Buffer.from(body).toString(),
  JSON.parse,
);

const append = (list) => (item) => {
  list.push(item);
};

const createHandler = ({ content, status, bodies }) => ({
  handle: pipe(
    readBody,
    append(bodies),
    () => ({ content, status }),
    toResponse,
  ),
});

const clientOf = ({ library, content, status, bodies = [] }) =>
  pipe(
    { content, status, bodies },
    createHandler,
    (requestHandler) =>
      new library.DynamoDBClient({ ...config, maxAttempts: 1, requestHandler }),
  );

const toMethod = (name) => name[0].toLowerCase() + name.slice(1);

// The ways to send a command
const SENDERS = {
  "with DynamoDBDocumentClient": ({
    library,
    client,
    name,
    input,
    translate,
  }) =>
    library.DynamoDBDocumentClient.from(client, translate()).send(
      new library[name + "Command"](input),
    ),
  "with DynamoDBDocument": ({ library, client, name, input, translate }) =>
    library.DynamoDBDocument.from(client, translate())[toMethod(name)](input),
  "with DynamoDBClient": ({ library, client, name, input }) =>
    client.send(new library[name + "Command"](input)),
};

const errorOf = pick(["name", "message", "Item"]);

const run =
  ({ send, call: [name, input, content, status], translate }) =>
  (library) =>
    pipe(
      { library, name, input, content, status, translate, bodies: [] },
      assign({ client: clientOf }),
      all({
        output: tryCatch(pipe(send, omit(["$metadata"])), errorOf),
        bodies: get("bodies"),
      }),
    );

const compare = (options) =>
  pipe([ours, sdk], map(run(options)), ([actual, expected]) =>
    assert.deepEqual(actual, expected, options.call[0]),
  );

// A new object for each client: the AWS SDK changes it.
const TRANSLATIONS = [
  () => undefined,
  () => ({
    marshallOptions: {
      removeUndefinedValues: true,
      convertClassInstanceToMap: true,
    },
    unmarshallOptions: { wrapNumbers: prepend("n") },
  }),
];

describe("The commands are the ones of the AWS SDK", () =>
  pipe(
    SENDERS,
    Object.entries,
    forEach(([name, send]) =>
      test(name, () =>
        pipe(
          TRANSLATIONS,
          flatMap((translate) =>
            CALLS.map((call) => ({ call, translate, send })),
          ),
          forEach(compare),
        ),
      ),
    ),
  ));

test("A command of DynamoDB keeps its values", () =>
  pipe(
    { library: ours, content: { Item: attributes } },
    clientOf,
    (client) =>
      document.DynamoDBDocumentClient.from(client).send(
        new v3.GetItemCommand({ TableName, Key: { id: { S: "1" } } }),
      ),
    get("Item.id"),
    expect({ S: "1" }),
  ));

// Each request takes the next page.
const answers = (pages) =>
  pipe(
    { pages, bodies: [] },
    assign({
      client: ({ pages, bodies }) =>
        new v3.DynamoDBClient({
          ...config,
          requestHandler: {
            handle: (request) =>
              createHandler({ content: pages[bodies.length], bodies }).handle(
                request,
              ),
          },
        }),
    }),
    assign({
      client: pipe(get("client"), (client) =>
        document.DynamoDBDocument.from(client),
      ),
    }),
  );

const readPages = ({ paginate, input, pages, field }) =>
  pipe(
    pages,
    answers,
    all({
      pages: pipe(({ client }) => paginate({ client }, input), Array.fromAsync),
      bodies: get("bodies"),
    }),
    all({
      items: pipe(get("pages"), pluck("Items.0.id")),
      starts: pipe(get("bodies"), pluck(field)),
    }),
  );

const PAGES = [
  { Items: [{ id: { N: "1" } }], LastEvaluatedKey: { id: { N: "1" } } },
  { Items: [{ id: { N: "2" } }] },
];

const checkPages = (paginate) =>
  pipe(
    {
      paginate,
      input: { TableName },
      pages: PAGES,
      field: "ExclusiveStartKey",
    },
    readPages,
    expect({ items: [1, 2], starts: [undefined, { id: { N: "1" } }] }),
  );

test("paginateQuery and paginateScan give the pages", () =>
  pipe(
    document,
    ({ paginateQuery, paginateScan }) => [paginateQuery, paginateScan],
    forEach((paginate) => checkPages(paginate)),
  ));

const REST = { [TableName]: { Keys: [{ id: { N: "2" } }] } };

const BATCHES = [
  { Responses: {}, UnprocessedKeys: REST },
  { Responses: {}, UnprocessedKeys: {} },
];

const RequestItems = { [TableName]: { Keys: [{ id: 1 }, { id: 2 }] } };

const checkBatches = (paginate) =>
  pipe(
    BATCHES,
    answers,
    tap(pipe(paginate, Array.fromAsync)),
    get("bodies"),
    pluck("RequestItems.table.Keys.length"),
    expect([2, 1]),
  );

test("paginatedBatchGet asks for the keys which are left", () =>
  pipe(
    [
      ({ client }) => document.paginatedBatchGet({ client }, { RequestItems }),
      ({ client }) => client.paginatedBatchGet({ RequestItems }),
    ],
    forEach((paginate) => checkBatches(paginate)),
  ));

const { DynamoDBDocumentClient } = document;

const createDocumentClient = (target) => DynamoDBDocumentClient.from(target);

const checkDestroyed = ({ toTarget, count }) =>
  pipe(
    { toDestroy: () => mock.fn() },
    ({ toDestroy }) => ({ destroy: toDestroy() }),
    tap(
      pipe(
        ({ destroy }) => ({ ...config, requestHandler: { destroy } }),
        toTarget,
        createDocumentClient,
        callProp("destroy"),
      ),
    ),
    ({ destroy }) => destroy.mock.callCount(),
    expect(count),
  );

test("A client which it created is destroyed", () =>
  checkDestroyed({ toTarget: identity, count: 1 }));

test("A client which it received is kept", () =>
  checkDestroyed({
    toTarget: (options) => new v3.DynamoDBClient(options),
    count: 0,
  }));

test("Its configuration is optional", () =>
  assert.ok(DynamoDBDocumentClient.from().config));

test("It has the exports of the AWS SDK", () =>
  pipe(
    sdkDocument,
    omit(keys(document)),
    keys,
    // The classes of its internals, and what Node.js adds to a CommonJS module
    expect(["$Command", "__Client", "default", "module.exports"]),
  ));
