import assert from "node:assert/strict";
import {
  all,
  assign,
  first,
  get,
  identity,
  map,
  noop,
  omit,
  pipe,
  tap,
  tryCatch,
} from "riocuru";
import { createHandler } from "./answer.js";
import { config } from "./mock.js";

// Sends the same command with our v3 client and with the one of the AWS SDK

// The AWS SDK logs some warnings, ours logs nothing.
const logger = { debug: noop, info: noop, warn: noop, error: noop };

const send = ({ library, name, requestHandler, action, input, options }) =>
  new library[name]({
    ...config,
    maxAttempts: 1,
    logger,
    requestHandler,
    ...options,
  }).send(new library[action + "Command"](input));

const describeError = assign({
  name: get("name"),
  message: get("message"),
  type: get("constructor.name"),
});

const withHandler = assign({
  requestHandler: pipe(
    ({ answer, requests }) => ({ ...answer, requests }),
    createHandler,
  ),
});

// Without the fields which are undefined
const toPlain = pipe(JSON.stringify, JSON.parse);

const observe = ({ describeRequest, describeResult = identity, ...context }) =>
  pipe(
    { ...context, requests: [] },
    withHandler,
    assign({ result: tryCatch(send, describeError) }),
    all({
      requests: pipe(get("requests"), map(describeRequest)),
      result: pipe(get("result"), omit(["$metadata"]), describeResult),
    }),
    toPlain,
  );

// { v3, sdk, name, describeRequest, describeResult } => { action, input, options, answer }
// => { requests, result } of our client, once they are the ones of the AWS SDK
export const compareClients =
  ({ v3, sdk, ...common }) =>
  (context) =>
    pipe(
      [v3, sdk],
      map((library) => observe({ ...common, ...context, library })),
      tap(([ours, theirs]) => assert.deepEqual(ours, theirs)),
      first,
    );

export const bodyText = ({ body }) => Buffer.from(body ?? "").toString();
