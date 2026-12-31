import { sharedActions } from "./compatibility.js";
/* eslint-disable riocuru/no-multiple-params -- The API of aws-client and of the AWS SDK. */
import assert from "node:assert/strict";
import {
  assign,
  filter,
  filterOut,
  find,
  forEach,
  get,
  isIn,
  keys,
  map,
  pick,
  pipe,
  reject,
  switchCase,
  tap,
  tryCatch,
  values,
  endsWith,
  startsWith,
} from "riocuru";
import { config } from "./mock.js";

// The v3 entry point as a client of aws-client, to compare it with the AWS SDK
export const asClient =
  ({ v3, name }) =>
  (config) =>
  (action, input) =>
    new v3[name](config).send(new v3[`${action}Command`](input));

const isException = (value) => value?.prototype instanceof Error;

const fields = pipe(
  assign({ message: get("message") }),
  pick(["name", "message", "$fault", "$metadata", "$retryable", "isBase"]),
);

const errorOptions = {
  name: "Other",
  $fault: "client",
  message: "reason",
  $metadata: { httpStatusCode: 400 },
};

// SNSServiceException, the class that the other ones extend
const isInstanceOfBase = pipe(
  values,
  find(pipe(get("name", ""), endsWith("ServiceException"))),
  (Base) => (error) => error instanceof Base,
);

const create = (module) => (name) =>
  pipe(
    errorOptions,
    (options) => new module[name](options),
    assign({ isBase: isInstanceOfBase(module) }),
    fields,
  );

// The same classes of errors, with the same fields
export const compareExceptions = ({ v3, sdk }) =>
  pipe(
    sdk,
    keys,
    filter((name) => isException(sdk[name])),
    forEach((name) =>
      assert.deepEqual(create(v3)(name), create(sdk)(name), name),
    ),
  );

const parameterNames = switchCase(
  startsWith("{"),
  pipe(JSON.parse, keys),
  (body) => [...new URLSearchParams(body).keys()],
);

// The transport keeps the body, and fails.
const keepBody = (sent) =>
  pipe(
    tap(({ body }) => sent.push(body)),
    () => reject(new Error("not sent")),
  );

const createClient = ({ module, name, sent }) =>
  new module[name]({
    ...config,
    maxAttempts: 1,
    requestHandler: { handle: keepBody(sent) },
  });

// Sends an empty input, and gives the names of its parameters
const parametersOf = ({ module, name }) =>
  pipe(
    (action) => ({ module, name, action, sent: [] }),
    assign({
      client: createClient,
      command: ({ action }) => new module[`${action}Command`]({}),
    }),
    tryCatch(
      ({ client, command }) => client.send(command),
      (...[, { sent }]) => parameterNames(sent[0] ?? ""),
    ),
  );

// The fields that the client fills when they are missing: a token to send again
export const compareDefaults = ({ v3, sdk, name, model, except = [] }) =>
  pipe(
    model,
    get("operations"),
    sharedActions(sdk),
    filterOut(isIn(except)),
    forEach((action) =>
      pipe(
        [v3, sdk],
        map((module) => parametersOf({ module, name })(action)),
        ([actual, expected]) => assert.deepEqual(actual, expected, action),
      ),
    ),
  );
