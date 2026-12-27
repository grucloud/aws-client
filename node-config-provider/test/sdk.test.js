import test from "node:test";
import assert from "node:assert/strict";
import {
  pipe,
  all,
  eq,
  filterOut,
  flatMap,
  forEach,
  get,
  isPlainObject,
  map,
  pick,
  tap,
  tryCatch,
  when,
} from "riocuru";
import * as sdk from "@smithy/node-config-provider";
import { loadConfig } from "@grucloud/node-config-provider";
import { files } from "../../test/fakeAwsEnv.js";

// Compare with the AWS SDK: same files, same result.

const same = ([actual, expected]) => assert.deepEqual(actual, expected);

const withoutUndefined = when(
  isPlainObject,
  pipe(Object.entries, filterOut(eq(get(1), undefined)), Object.fromEntries),
);

const outcome = (provider) =>
  tryCatch(pipe(provider, withoutUndefined), pick(["name", "message"]))();

const selectors = [
  { configFileSelector: get("region") },
  { configFileSelector: get("region"), default: "none" },
  { configFileSelector: get("region"), default: () => "computed" },
  { configFileSelector: get(["s3.addressing_style"]) },
  { configFileSelector: ({ missing }) => missing.length, default: "none" },
  {
    environmentVariableSelector: get("AWS_ACCESS_KEY_ID"),
    configFileSelector: get("region"),
  },
  {
    environmentVariableSelector: get("AWS_REGION"),
    configFileSelector: (...[profile, sections]) => ({ profile, sections }),
  },
];

const valueOf =
  (load) =>
  ({ selector, ...options }) =>
    outcome(load(selector, { ...files, ...options }));

const compareConfig = pipe(
  all([valueOf(loadConfig), valueOf(sdk.loadConfig)]),
  same,
);

const names = [
  "static",
  "both",
  "quoted",
  "nested",
  "unprefixed",
  "nope",
  undefined,
];

const withSelectors = (options) =>
  pipe(
    selectors,
    map((selector) => ({ ...options, selector })),
  );

test("loadConfig finds the values of the AWS SDK", () =>
  pipe(
    names,
    flatMap((profile) => [
      { profile, preferredFile: "config" },
      { profile, preferredFile: "credentials" },
    ]),
    flatMap(withSelectors),
    tap((cases) => assert.equal(cases.length, 98)),
    forEach(compareConfig),
  ));

// A normal read should keep the first region. A forced refresh must replace it.
const regionReads = (factory) =>
  pipe(
    ["eu-west-1", "us-east-2"],
    (regions) => ({ environmentVariableSelector: () => regions.shift() }),
    factory,
    (read) => pipe([{}, {}, { forceRefresh: true }, {}], map.series(read)),
  );

test("loadConfig refreshes the cached region when requested", () =>
  pipe(
    {},
    all({
      actual: () => regionReads(loadConfig),
      expected: () => regionReads(sdk.loadConfig),
    }),
    ({ actual, expected }) => assert.deepEqual(actual, expected),
  ));
