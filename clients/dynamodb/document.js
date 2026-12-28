/* eslint-disable riocuru/no-class, riocuru/no-multiple-params -- The API of the AWS SDK. */
import {
  Client,
  Command,
  createAggregate,
  createPaginator,
} from "@grucloud/aws-client-core/v3";
import {
  all,
  and,
  applyTo,
  eq,
  filter,
  filterOut,
  first,
  get,
  identity,
  isEmpty,
  isFunction,
  isPlainObject,
  last,
  map,
  memoize,
  not,
  pipe,
  size,
  switchCase,
  tap,
  unless,
} from "riocuru";
import * as v3 from "./v3.js";
import { marshall, unmarshall } from "./util.js";

export { Client as __Client, Command as $Command };
export { NumberValueImpl as NumberValue } from "./util.js";

// The document client of @aws-sdk/lib-dynamodb: it takes and gives the values of
// JavaScript instead of { S: "text" }. The schemas of the operations tell where they are.

const isAttribute = and(isPlainObject, get("NULL"), get("BOOL"));

const translateEntry =
  (translatorOf) =>
  ([key, value]) => [key, translatorOf(key)(value)];

// As in the AWS SDK, the functions and the undefined values are left out.
const translateFields = (translatorOf) =>
  unless(
    isEmpty,
    pipe(
      Object.entries,
      filterOut(pipe(last, isFunction)),
      map((entry) => translateEntry(translatorOf)(entry)),
      filter(pipe(last, not(eq(undefined)))),
      Object.fromEntries,
    ),
  );

const translateList = (translate) =>
  unless(
    isEmpty,
    pipe(
      filterOut(isFunction),
      map((value) => translate(value)),
    ),
  );

const constantly = (value) => () => value;

const translateEach = (toTranslator) => (convert) =>
  pipe({ convert }, get("convert"), toTranslator, translateList);

const translateMap = (toTranslator) => (convert) =>
  pipe({ convert }, get("convert"), toTranslator, constantly, translateFields);

const translateStructure = (toTranslators) => (convert) =>
  pipe(toTranslators, map(applyTo(convert)), (translators) =>
    translateFields((key) => translators[key] ?? identity),
  );

const translatorOfPart = (shape) => translatorOf(shape);

// The shape => convert => the function which converts the values in this shape
const translatorOf = switchCase(
  isAttribute,
  () => (convert) => unless(eq(undefined), (value) => convert(value)),
  and(Array.isArray, eq(size, 1)),
  pipe(first, translatorOfPart, translateEach),
  // The name of the key, the name of the value, and its shape
  Array.isArray,
  pipe(last, translatorOfPart, translateMap),
  isPlainObject,
  pipe(
    map((shape) => translatorOf(shape)),
    translateStructure,
  ),
  constantly(constantly(identity)),
);

const toMarshall =
  ({ marshallOptions }) =>
  (value) =>
    marshall(value, { convertTopLevelContainer: true, ...marshallOptions });

const toUnmarshall =
  ({ unmarshallOptions }) =>
  (value) =>
    unmarshall(value, { convertWithoutMapWrapper: true, ...unmarshallOptions });

const sendTranslated = (client, options) => (command) =>
  client.send(command, options);

export class DynamoDBDocumentClientCommand extends Command {
  constructor(input = {}) {
    super();
    this.input = input;
  }

  // Sends the command of DynamoDB with a DynamoDBClient
  sendTo({ client, options, translateConfig = {} }) {
    const { ClientCommand, translators } = this.constructor;
    const { input, output } = translators();
    const toInput = input(toMarshall(translateConfig));
    return pipe(
      () => Promise.try(toInput, this.input),
      (input) => new ClientCommand(input),
      tap((command) => {
        command.middlewareStack = this.middlewareStack;
      }),
      sendTranslated(client, options),
      output(toUnmarshall(translateConfig)),
    )();
  }
}

const compile = pipe(
  (ClientCommand) => new ClientCommand(),
  get("operation.schema"),
  all({
    input: pipe(first, translatorOf),
    output: pipe(get("1"), translatorOf),
  }),
);

// The schema is only read when the command is used.
const createCommand = (name, ClientCommand) =>
  Object.defineProperties(class extends DynamoDBDocumentClientCommand {}, {
    name: { value: name },
    ClientCommand: { value: ClientCommand },
    translators: { value: memoize()(() => compile(ClientCommand)) },
  });

export const BatchExecuteStatementCommand = /* @__PURE__ */ createCommand(
  "BatchExecuteStatementCommand",
  v3.BatchExecuteStatementCommand,
);

export const BatchGetCommand = /* @__PURE__ */ createCommand(
  "BatchGetCommand",
  v3.BatchGetItemCommand,
);

export const BatchWriteCommand = /* @__PURE__ */ createCommand(
  "BatchWriteCommand",
  v3.BatchWriteItemCommand,
);

export const DeleteCommand = /* @__PURE__ */ createCommand(
  "DeleteCommand",
  v3.DeleteItemCommand,
);

export const DescribeExportCommand = /* @__PURE__ */ createCommand(
  "DescribeExportCommand",
  v3.DescribeExportCommand,
);

export const ExecuteStatementCommand = /* @__PURE__ */ createCommand(
  "ExecuteStatementCommand",
  v3.ExecuteStatementCommand,
);

export const ExecuteTransactionCommand = /* @__PURE__ */ createCommand(
  "ExecuteTransactionCommand",
  v3.ExecuteTransactionCommand,
);

export const ExportTableToPointInTimeCommand = /* @__PURE__ */ createCommand(
  "ExportTableToPointInTimeCommand",
  v3.ExportTableToPointInTimeCommand,
);

export const GetCommand = /* @__PURE__ */ createCommand(
  "GetCommand",
  v3.GetItemCommand,
);

export const PutCommand = /* @__PURE__ */ createCommand(
  "PutCommand",
  v3.PutItemCommand,
);

export const QueryCommand = /* @__PURE__ */ createCommand(
  "QueryCommand",
  v3.QueryCommand,
);

export const ScanCommand = /* @__PURE__ */ createCommand(
  "ScanCommand",
  v3.ScanCommand,
);

export const SearchVectorsCommand = /* @__PURE__ */ createCommand(
  "SearchVectorsCommand",
  v3.SearchVectorsCommand,
);

export const TransactGetCommand = /* @__PURE__ */ createCommand(
  "TransactGetCommand",
  v3.TransactGetItemsCommand,
);

export const TransactWriteCommand = /* @__PURE__ */ createCommand(
  "TransactWriteCommand",
  v3.TransactWriteItemsCommand,
);

export const UpdateCommand = /* @__PURE__ */ createCommand(
  "UpdateCommand",
  v3.UpdateItemCommand,
);

export class DynamoDBDocumentClient extends Client {
  constructor(client, translateConfig) {
    super();
    this.client = client;
    this.middlewareStack = client.middlewareStack;
    this.config = { ...client.config, translateConfig };
  }

  // With a configuration, the client of DynamoDB belongs to this one, which destroys it.
  static from(clientOrConfig = {}, translateConfig) {
    const ownedClient = pipe(
      { clientOrConfig },
      switchCase(
        pipe(get("clientOrConfig.send"), isFunction),
        undefined,
        () => new v3.DynamoDBClient(clientOrConfig),
      ),
    );
    const document = new this(ownedClient ?? clientOrConfig, translateConfig);
    document.ownedClient = ownedClient;
    return document;
  }

  // Also the commands of DynamoDB, whose values are not converted
  send(command, options) {
    const { client, config } = this;
    const target = { client, options, translateConfig: config.translateConfig };
    return pipe(
      { command },
      switchCase(
        get("command.sendTo"),
        () => command.sendTo(target),
        () => client.send(command, options),
      ),
    );
  }

  destroy() {
    this.ownedClient?.destroy();
  }
}

const service = {
  serviceId: "DynamoDBDocument",
  Client: DynamoDBDocumentClient,
};

export const paginateQuery = /* @__PURE__ */ createPaginator(
  service,
  QueryCommand,
  "ExclusiveStartKey",
  "LastEvaluatedKey",
  "Limit",
);

export const paginateScan = /* @__PURE__ */ createPaginator(
  service,
  ScanCommand,
  "ExclusiveStartKey",
  "LastEvaluatedKey",
  "Limit",
);

// The answers of BatchGet, until DynamoDB has read all the keys
/* eslint-disable riocuru/no-imperative-control-flow, riocuru/no-mutable-binding -- A generator, which asks for a page when the previous one is used. */
export async function* paginatedBatchGet({ client }, input) {
  let { RequestItems } = input;
  while (!isEmpty(RequestItems)) {
    const page = await client.send(
      new BatchGetCommand({ ...input, RequestItems }),
    );
    yield page;
    RequestItems = page.UnprocessedKeys;
  }
}
/* eslint-enable riocuru/no-imperative-control-flow, riocuru/no-mutable-binding */

const withBatches = (Document) =>
  Object.defineProperty(Document.prototype, "paginatedBatchGet", {
    value(input) {
      return paginatedBatchGet({ client: this }, input);
    },
  }).constructor;

// document.get(input), document.put(input)…
export const DynamoDBDocument = /* @__PURE__ */ withBatches(
  /* @__PURE__ */ createAggregate(service, [
    BatchExecuteStatementCommand,
    BatchGetCommand,
    BatchWriteCommand,
    DeleteCommand,
    DescribeExportCommand,
    ExecuteStatementCommand,
    ExecuteTransactionCommand,
    ExportTableToPointInTimeCommand,
    GetCommand,
    PutCommand,
    QueryCommand,
    ScanCommand,
    SearchVectorsCommand,
    TransactGetCommand,
    TransactWriteCommand,
    UpdateCommand,
  ]),
);
