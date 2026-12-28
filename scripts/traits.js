import {
  all,
  and,
  callProp,
  eq,
  filter,
  get,
  identity,
  isIn,
  find,
  first,
  last,
  map,
  not,
  pipe,
  prepend,
  reject,
  switchCase,
  values,
} from "riocuru";
import { toSource } from "./jmespath.js";
import { type } from "./shapes.js";

// The traits of the operations that the v3 clients use: the pages and the waiters

const PAGINATED = "smithy.api#paginated";

const WAITABLE = "smithy.waiters#waitable";

const nameOf = pipe(callProp("split", "#"), last);

const errorNames = pipe(
  Object.entries,
  filter(pipe(last, get(["traits", "smithy.api#error"]))),
  map(pipe(first, nameOf)),
);

// AWS Query answers a code, NotFound, for the error that the model and the AWS SDK
// name NotFoundException. Keep the names that differ: { NotFound: "NotFoundException" }
export const errors = (shapes) =>
  pipe(
    shapes,
    Object.entries,
    map(([id, { traits }]) => [
      traits?.["aws.protocols#awsQueryError"]?.code,
      nameOf(id),
    ]),
    filter(and(first, pipe(first, not(isIn(errorNames(shapes)))))),
    Object.fromEntries,
  );

// { ListTopics: trait }, for the operations which have it
const traitsOf = (name) =>
  pipe(
    Object.entries,
    filter(pipe(get("1"), type("operation"))),
    filter(get(["1", "traits", name])),
    map(([id, { traits }]) => [nameOf(id), traits[name]]),
  );

const defaultsOf = pipe(
  values,
  find(type("service")),
  get(["traits", PAGINATED], {}),
);

// { ListTopics: ["NextToken", "NextToken"] }: the field of the input, the one of the output,
// and the one with the size of a page
export const paginators = pipe(
  all({ defaults: defaultsOf, operations: traitsOf(PAGINATED) }),
  ({ defaults, operations }) =>
    pipe(
      operations,
      map(([action, trait]) => [action, { ...defaults, ...trait }]),
      map(([action, { inputToken, outputToken, pageSize }]) => [
        action,
        [inputToken, outputToken, pageSize].filter(Boolean),
      ]),
      Object.fromEntries,
    ),
);

const STATES = { success: "SUCCESS", failure: "FAILURE", retry: "RETRY" };

const unsupported = ([name]) =>
  reject(new Error(`Unsupported matcher of a waiter: ${name}`));

const toExpected = switchCase(
  eq(get("comparator"), "booleanEquals"),
  eq(get("expected"), "true"),
  get("expected"),
);

const toOutput = pipe(
  get("1"),
  all([get("comparator"), toExpected, pipe(get("path"), toSource)]),
);

// A model may give the code of an error: the client has its name.
const toErrorType =
  (names) =>
  ([type, value]) =>
    pipe(value, nameOf, (name) => [type, names[name] ?? name]);

// { output: { path, expected, comparator } } => [comparator, expected, source]
const toMatcher = (names) =>
  switchCase(
    eq(first, "success"),
    identity,
    eq(first, "errorType"),
    toErrorType(names),
    eq(first, "output"),
    toOutput,
    unsupported,
  );

const toAcceptor =
  (names) =>
  ({ state, matcher }) =>
    pipe(
      matcher,
      Object.entries,
      first,
      toMatcher(names),
      prepend([STATES[state]]),
    );

const toWaiter =
  (names) =>
  ([action, trait]) =>
    pipe(
      trait,
      Object.entries,
      map(([name, { acceptors, minDelay = 2, maxDelay = 120 }]) => [
        name,
        {
          action,
          minDelay,
          maxDelay,
          acceptors: acceptors.map(toAcceptor(names)),
        },
      ]),
    );

// { TableExists: { action, minDelay, maxDelay, acceptors } }
export const waiters = pipe(
  all({ names: errors, operations: traitsOf(WAITABLE) }),
  ({ names, operations }) => operations.map(toWaiter(names)),
  callProp("flat"),
  Object.fromEntries,
);
