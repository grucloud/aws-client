import {
  and,
  pipe,
  get,
  gt,
  identity,
  isObject,
  map,
  switchCase,
} from "riocuru";

// Negative integers refer to shared shapes. Resolve only the branches used by this client.
const expand = (state) =>
  switchCase(
    and(Number.isInteger, gt(0)),
    (ref) => (state.cache[-ref - 1] ??= expand(state)(state.shapes[-ref - 1])),
    isObject,
    map((child) => expand(state)(child)),
    identity,
  );

const lookup =
  ({ operations, shapes }, cache = [], actions = Object.create(null)) =>
  (action) =>
    (actions[action] ??= expand({ cache, shapes })(operations[action]));

export const operationOf = switchCase(
  get("shapes"),
  lookup,
  ({ operations }) =>
    (action) =>
      pipe(operations, get([action])),
);
