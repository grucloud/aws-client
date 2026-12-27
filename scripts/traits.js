import {
  all,
  callProp,
  eq,
  filter,
  get,
  identity,
  find,
  first,
  last,
  map,
  pipe,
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

// { output: { path, expected, comparator } } => [comparator, expected, source]
const toMatcher = switchCase(
  eq(first, "success"),
  identity,
  eq(first, "errorType"),
  ([name, value]) => [name, nameOf(value)],
  eq(first, "output"),
  pipe(
    get("1"),
    all([get("comparator"), toExpected, pipe(get("path"), toSource)]),
  ),
  unsupported,
);

const toAcceptor = ({ state, matcher }) => [
  STATES[state],
  ...toMatcher(Object.entries(matcher)[0]),
];

// { TableExists: { action, minDelay, maxDelay, acceptors } }
export const waiters = pipe(
  traitsOf(WAITABLE),
  map(([action, trait]) =>
    pipe(
      trait,
      Object.entries,
      map(([name, { acceptors, minDelay = 2, maxDelay = 120 }]) => [
        name,
        { action, minDelay, maxDelay, acceptors: acceptors.map(toAcceptor) },
      ]),
    ),
  ),
  callProp("flat"),
  Object.fromEntries,
);
