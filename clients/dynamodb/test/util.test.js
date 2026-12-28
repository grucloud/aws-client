import assert from "node:assert/strict";
import { describe, test } from "node:test";
import {
  all,
  callProp,
  flatMap,
  forEach,
  get,
  map,
  objOf,
  pipe,
  prepend,
  tap,
  tryCatch,
} from "riocuru";
import * as sdk from "@aws-sdk/util-dynamodb";
import * as ours from "@grucloud/aws-client-dynamodb/util";
import { expect } from "../../../test/mock.js";

// The conversions, compared with the ones of @aws-sdk/util-dynamodb

const inherited = Object.create({ inherited: 1 }, { own: { value: 2 } });

// eslint-disable-next-line riocuru/no-class -- An instance of a class, which is converted with convertClassInstanceToMap.
class Item {
  a = 1;
  b = undefined;
}

const instance = new Item();

const symbol = JSON.parse('{ "__proto__": { "a": 1 }, "b": 2 }');

const VALUES = [
  undefined,
  null,
  "",
  "a",
  0,
  1.5,
  1e21,
  NaN,
  Infinity,
  -Infinity,
  2 ** 53,
  -(2 ** 53),
  2n ** 70n,
  true,
  false,
  new Boolean(false),
  new Number(3),
  new String("x"),
  () => 1,
  [],
  {},
  [1, undefined, () => 1, "a"],
  { a: undefined, b: () => 1, c: null },
  { constructor: "x" },
  symbol,
  inherited,
  instance,
  new Date(0),
  new Set(),
  new Set([undefined, 1]),
  new Set([1, 2]),
  new Set([1, NaN]),
  new Set([1, "a"]),
  new Set(["a"]),
  new Set([1n]),
  new Set([Uint8Array.of(1)]),
  new Set([{}]),
  new Map([
    ["a", 1],
    ["b", undefined],
  ]),
  Uint8Array.of(1, 2),
  new Uint8Array(),
  Buffer.from("a"),
  { deep: [{ a: new Set(["x"]) }] },
];

const OPTIONS = [
  undefined,
  { removeUndefinedValues: true },
  { convertEmptyValues: true },
  { convertClassInstanceToMap: true },
  { convertTopLevelContainer: true },
  { allowImpreciseNumbers: true },
];

const ATTRIBUTES = [
  { S: "a" },
  { N: "1.5" },
  { N: "9007199254740993" },
  { N: "9007199254740993.5" },
  { N: "Infinity" },
  { BOOL: false },
  { NULL: true },
  { B: Uint8Array.of(1) },
  { L: [{ S: "a" }, { N: "2" }] },
  { M: { a: { M: {} } } },
  { M: JSON.parse('{ "__proto__": { "S": "a" } }') },
  { NS: ["1", "9007199254740993"] },
  { SS: ["a"] },
  { BS: [Uint8Array.of(1)] },
  { S: undefined, N: "1" },
  { S: undefined },
  { X: 1 },
];

// The error names the package where NumberValue is.
const errorOf = ({ name, message }) => ({
  name,
  message: message.replace(/@\S+dynamodb(\/document)?\./, "the package"),
});

const run = ({ name, args }) =>
  map(tryCatch((library) => library[name](...args), errorOf));

const compare = (options) =>
  pipe([ours, sdk], run(options), ([actual, expected]) =>
    assert.deepEqual(actual, expected),
  );

const compareAll = ({ name, values, options }) =>
  pipe(
    values,
    flatMap((value) =>
      options.map((option) => ({ name, args: [value, option] })),
    ),
    forEach((call) => compare(call)),
  );

describe("The conversions are the ones of the AWS SDK", () => {
  test("marshall", () =>
    compareAll({ name: "marshall", values: VALUES, options: OPTIONS }));

  test("convertToAttr", () =>
    compareAll({ name: "convertToAttr", values: VALUES, options: OPTIONS }));

  test("unmarshall one value", () =>
    compareAll({
      name: "unmarshall",
      values: ATTRIBUTES,
      options: [
        { convertWithoutMapWrapper: true },
        { convertWithoutMapWrapper: true, wrapNumbers: prepend("n") },
      ],
    }));

  test("unmarshall an item", () =>
    compareAll({
      name: "unmarshall",
      values: ATTRIBUTES.map(objOf("value")),
      options: [undefined],
    }));

  test("convertToNative", () =>
    compareAll({
      name: "convertToNative",
      values: ATTRIBUTES,
      options: [undefined],
    }));
});

const BYTES = new Uint8Array([1]);

const SETS = [
  ["a", null],
  ["", null],
  [1, null],
  [2n, null],
  [BYTES, null],
  [null, "a"],
  ["a", undefined],
  ["a", 1],
  ["a", 2n],
  ["a", true],
  ["a", {}],
  ["a", ["b", "c"]],
  [1, "2"],
  [1, true],
  [2n, 1.5],
  [2n, "a"],
];

test("the values of a set are the ones of the AWS SDK", () =>
  compareAll({
    name: "marshall",
    values: SETS.map((values) => ({ value: { set: new Set(values) } })),
    options: [undefined, { removeUndefinedValues: true }],
  }));

const PROMISE = Promise.resolve(1);

// Nothing waits for a promise: the functions give their result, or throw, at once.
const UNUSUAL = [
  PROMISE,
  [PROMISE],
  { a: PROMISE },
  { set: new Set([PROMISE]) },
  { set: new Set(["a", PROMISE]) },
  { set: new Set([1, PROMISE]) },
  { set: new Set([BYTES, PROMISE]) },
  { then: "a" },
  // A list with holes
  // prettier-ignore
  [, "a"],
  { set: new Set([new String("a")]) },
  { set: new Set([new Number(1)]) },
];

test("the unusual values have the result of the AWS SDK", () =>
  compareAll({
    name: "marshall",
    values: UNUSUAL.map(objOf("value")),
    options: OPTIONS,
  }));

test("a set with null is refused, instead of sending the text null", () =>
  assert.throws(() => ours.marshall({ set: new Set(["a", null]) }), TypeError));

const NUMBERS = [1, "1.10", 5n, { N: "3" }, 2 ** 53, NaN, new Number(4)];

// What a NumberValue gives, and how it is converted
const describeNumber = ({ library, number }) =>
  pipe(
    { number },
    ({ number }) => library.NumberValueImpl.from(number),
    all({
      value: get("value"),
      text: String,
      valueOf: callProp("valueOf"),
      attribute: callProp("toAttributeValue"),
      item: pipe(
        (value) => ({ value, set: new Set([value]) }),
        library.marshall,
      ),
    }),
  );

test("NumberValue is the one of the AWS SDK", () =>
  pipe(
    NUMBERS,
    forEach((number) =>
      pipe(
        [ours, sdk],
        map(
          tryCatch((library) => describeNumber({ library, number }), errorOf),
        ),
        ([actual, expected]) => assert.deepEqual(actual, expected),
      ),
    ),
  ));

test("A number is given as a NumberValue with wrapNumbers", () =>
  pipe(
    { id: { N: "123" } },
    (item) => ours.unmarshall(item, { wrapNumbers: true }),
    get("id"),
    tap((id) => assert.ok(id instanceof ours.NumberValueImpl)),
    callProp("toBigInt"),
    expect(123n),
  ));
