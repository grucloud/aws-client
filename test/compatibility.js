import assert from "node:assert/strict";
import { isDeepStrictEqual } from "node:util";
import { NormalizedSchema } from "@smithy/core/schema";
import {
  dropLast,
  pipe,
  filter,
  filterOut,
  map,
  forEach,
  get,
  keys,
  tap,
  switchCase,
  identity,
  isPlainObject,
  and,
  tryCatch,
  reject,
  when,
  split,
  join,
  assign,
  match,
  isIn,
  not,
  prepend,
  eq,
} from "riocuru";
import { field } from "../aws-client-core/query.js";

const seen = new Set();
const report = pipe(
  when(
    not(seen.has.bind(seen)),
    tap((value) => console.warn(`AWS SDK gap: ${value}`)),
  ),
  seen.add.bind(seen),
);

const unsupported = (prefix) => pipe(prepend(prefix), tap(report), () => false);
// S3 Object Lambda has a separate endpoint and is outside the S3 client.
export const objectLambdaCommand = "WriteGetObjectResponseCommand";

export const sharedActions = (sdk) =>
  pipe(
    keys,
    tap((actions) =>
      pipe(
        sdk,
        keys,
        filter((name) => /^\w+Command$/.test(name)),
        filterOut(and(() => sdk.S3Client, eq(objectLambdaCommand))),
        forEach((name) =>
          assert.ok(
            actions.includes(pipe(name, dropLast(7))),
            `Missing local operation ${name}`,
          ),
        ),
      ),
    ),
    filter(
      switchCase(
        (action) => sdk[`${action}Command`],
        true,
        unsupported("operation "),
      ),
    ),
  );

// Intersect only modeled structure members. Map keys, scalar values and
// transport details must never be filtered based on the observed response.
const shapeOf = (schema) =>
  switchCase(
    and(Array.isArray, () => schema.isListSchema()),
    ([item, ...rest]) => [shapeOf(schema.getValueSchema())(item), ...rest],
    and(Array.isArray, () => schema.isMapSchema()),
    ([key, value, item]) => [
      key,
      value,
      shapeOf(schema.getValueSchema())(item),
    ],
    and(isPlainObject, () => schema.isStructSchema()),
    (shape) => members(schema)(shape),
    identity,
  );

const members = (schema) =>
  pipe(
    Object.entries,
    filter(
      pipe(
        field,
        get("key"),
        switchCase(
          (key) => Object.hasOwn(schema.getMemberSchemas(), key),
          true,
          unsupported(`${schema.getName()}.`),
        ),
      ),
    ),
    map((entry) => [
      entry[0],
      shapeOf(schema.getMemberSchema(field(entry).key))(entry[1]),
    ]),
    Object.fromEntries,
  );

const restPart = (schema) =>
  pipe(
    Object.entries,
    map(([key, value]) => [
      key,
      pipe(
        key,
        switchCase(
          isIn(["body", "query", "headers"]),
          () => pipe(value, shapeOf(schema)),
          () => value,
        ),
      ),
    ]),
    Object.fromEntries,
  );

export const sharedOperation = ({ operation, Command }) =>
  pipe(
    {},
    (input) => new Command(input),
    get("schema"),
    ([, , , , input, output]) => [
      NormalizedSchema.of(input),
      NormalizedSchema.of(output),
    ],
    ([request, response]) =>
      pipe(
        operation,
        switchCase(
          Array.isArray,
          ([input, output, ...rest]) => [
            shapeOf(request)(input),
            shapeOf(response)(output),
            ...rest,
          ],
          assign({
            input: pipe(get("input", {}), restPart(request)),
            output: pipe(get("output", {}), restPart(response)),
          }),
        ),
      ),
  );

// Always run the complete fixture first. Retry an assertion only when the
// installed command schema proves that the fixture includes newer fields.
export const compareShared = ({ sdk, action, operation, compare }) =>
  pipe(
    operation,
    tryCatch(
      compare,
      switchCase(
        (error) => error instanceof assert.AssertionError,
        (error) =>
          pipe(
            operation,
            (original) => ({
              operation: original,
              Command: sdk[`${action}Command`],
            }),
            sharedOperation,
            switchCase(
              (common) => isDeepStrictEqual(common, operation),
              () => reject(error),
              compare,
            ),
          ),
        reject,
      ),
    ),
  );

// Only a missing export in the official client namespace is advisory.
const missingExport =
  /^.*\.ts\(\d+,\d+\): error TS2694: Namespace '"[^"]*\/node_modules\/@aws-sdk\/client-([\w-]+)\/dist-types\/index"' has no exported member '(\w+)'\.$/;
export const sharedDiagnostics = pipe(
  split("\n"),
  filterOut(
    pipe(
      match(missingExport),
      when(
        Boolean,
        tap(pipe(([, service, name]) => `${service}.${name}`, report)),
      ),
    ),
  ),
  join("\n"),
);
