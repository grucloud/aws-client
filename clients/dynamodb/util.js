import {
  and,
  append,
  assign,
  filter,
  filterOut,
  first,
  get,
  gt,
  identity,
  isEmpty,
  isFunction,
  isIn,
  lt,
  map,
  not,
  objOf,
  or,
  pipe,
  some,
  switchCase,
  tap,
  tryCatch,
  isNotEmpty,
} from "riocuru";

// The values of JavaScript and the ones of DynamoDB, { S: "text" }, as @aws-sdk/util-dynamodb
// converts them, with the same errors. A value may be anything, even a promise, which riocuru
// would wait for: it is always in a context, { data, options }.

const fail = (toMessage) => (context) => {
  throw new Error(toMessage(context));
};

// Not with eq, which would wait for a promise
const isUndefined = (value) => Object.is(value, undefined);

const isNull = (value) => Object.is(value, null);

// Not with isString, which accepts objects such as new String("a")
const typeIs = (type) => (value) => typeof value === type;

const isNumber = typeIs("number");

const isBigInt = typeIs("bigint");

const isText = typeIs("string");

const isObject = typeIs("object");

const isUnsafe = or(lt(Number.MAX_SAFE_INTEGER), gt(Number.MIN_SAFE_INTEGER));

const checkPrecision = tap.if(
  and(isNumber, or(isUnsafe, Number.isNaN)),
  fail(
    (number) =>
      `NumberValue should not be initialized with an imprecise number=${number}. Use a string instead.`,
  ),
);

const isNumberAttribute = and(isObject, (value) => "N" in value);

const toText = pipe(switchCase(isNumberAttribute, get("N"), identity), String);

// A number which JavaScript would round
// eslint-disable-next-line riocuru/no-class -- The class of the AWS SDK.
export class NumberValueImpl {
  constructor(value) {
    this.value = toText(value);
    checkPrecision(value.valueOf());
  }

  static from(value) {
    return new NumberValueImpl(value);
  }

  toAttributeValue() {
    return { N: this.toString() };
  }

  toBigInt() {
    return BigInt(this.toString());
  }

  toString() {
    return String(this.value);
  }

  valueOf() {
    return this.toString();
  }
}

const isNumberValue = (value) => value instanceof NumberValueImpl;

const BINARY = [
  "ArrayBuffer",
  "Blob",
  "Buffer",
  "DataView",
  "File",
  "Int8Array",
  "Uint8Array",
  "Uint8ClampedArray",
  "Int16Array",
  "Uint16Array",
  "Int32Array",
  "Uint32Array",
  "Float32Array",
  "Float64Array",
  "BigInt64Array",
  "BigUint64Array",
];

// Not with get, which reads the entries of a Map
const typeOf = (data) => data?.constructor?.name;

const isBinary = (data) => BINARY.includes(typeOf(data));

const toNull = () => ({ NULL: true });

// eslint-disable-next-line riocuru/prefer-get -- A stage after get would wait for a promise.
const dataIs = (predicate) => (context) => predicate(context.data);

const refuseUndefined = fail(
  () =>
    "Pass options.removeUndefinedValues=true to remove undefined values from map/array/set.",
);

const isSpecial = or(
  ({ data }) => Number.isNaN(data.valueOf()),
  pipe(get("number"), isIn([Infinity, -Infinity])),
);

const refuseSpecial = fail(
  ({ data }) => `Special numeric value ${data} is not allowed`,
);

const isImprecise = and(
  not(get("options.allowImpreciseNumbers")),
  pipe(get("number"), isUnsafe),
);

const limitOf = switchCase(
  pipe(get("number"), lt(0)),
  "greater than Number.MAX_SAFE_INTEGER",
  "lesser than Number.MIN_SAFE_INTEGER",
);

const refuseImprecise = fail(
  (context) =>
    `Number ${context.data} is ${limitOf(context)}. Use NumberValue from @grucloud/aws-client-dynamodb/document.`,
);

const textOf = ({ data }) => data.toString();

const numberText = pipe(
  // The text first: it has the error of null.
  ({ data, options }) => ({
    data,
    options,
    text: data.toString(),
    number: Number(data),
  }),
  tap.if(isSpecial, refuseSpecial),
  tap.if(isImprecise, refuseImprecise),
  get("text"),
);

const fromNumber = switchCase(
  // Neither special nor imprecise: most numbers
  ({ data }) => Number.isSafeInteger(data),
  ({ data }) => ({ N: data.toString() }),
  pipe(numberText, objOf("N")),
);

const isKept = ({ data, options }) =>
  // eslint-disable-next-line riocuru/no-logical-operators -- It runs for every value: and, or and not take a fifth of the time of marshall.
  !isFunction(data) && !(isUndefined(data) && options.removeUndefinedValues);

// flatMap leaves out the holes of a list.
const itemsOf = ({ data, options }) =>
  // eslint-disable-next-line riocuru/prefer-all -- all would wait for a promise.
  data.flatMap((item) => ({ data: item, options }));

const toEntry = (context) => [context.key, convert(context)];

const fromArray = pipe(
  itemsOf,
  filter(isKept),
  map((context) => convert(context)),
  objOf("L"),
);

const fromEntries = pipe(
  ({ entries, options }) =>
    entries.map(([key, data]) => ({ key, data, options })),
  filter(isKept),
  map(toEntry),
  Object.fromEntries,
  objOf("M"),
);

// With the inherited fields, as the AWS SDK does
/* eslint-disable riocuru/no-block-arrow, riocuru/no-imperative-control-flow -- Only for...in gives the inherited fields. */
const entriesOf = (data) => {
  const entries = [];
  for (const key in data) entries.push([key, data[key]]);
  return entries;
};
/* eslint-enable riocuru/no-block-arrow, riocuru/no-imperative-control-flow */

const fromObject = ({ data, options }) =>
  fromEntries({ entries: entriesOf(data), options });

const firstIs = (predicate) => pipe(first, dataIs(predicate));

// The first value gives the type of the set.
const fromValues = switchCase(
  firstIs(or(isNumberValue, isBigInt)),
  pipe(map(textOf), objOf("NS")),
  firstIs(isNumber),
  pipe(map(numberText), objOf("NS")),
  firstIs(isText),
  pipe(map(textOf), objOf("SS")),
  firstIs(isBinary),
  (values) => ({ BS: values.map(dataIs(identity)) }),
  fail(
    () =>
      "Only Number Set (NS), Binary Set (BS) or String Set (SS) are allowed.",
  ),
);

const refuseEmpty = fail(
  () => "Pass a non-empty set, or options.convertEmptyValues=true.",
);

const isRemoved = and(
  dataIs(isUndefined),
  get("options.removeUndefinedValues"),
);

const fromSet = ({ data, options }) =>
  pipe(
    { data: [...data], options },
    itemsOf,
    filterOut(isRemoved),
    tap.if(some(dataIs(isUndefined)), refuseUndefined),
    switchCase(
      isNotEmpty,
      fromValues,
      () => options.convertEmptyValues,
      toNull,
      refuseEmpty,
    ),
  );

const isConvertedEmpty = and(
  get("options.convertEmptyValues"),
  dataIs(isEmpty),
);

const fromBinary = switchCase(isConvertedEmpty, toNull, ({ data }) => ({
  B: data,
}));

const fromText = switchCase(isConvertedEmpty, toNull, ({ data }) => ({
  S: data.toString(),
}));

const CONVERTERS = new Map([
  ...BINARY.map((name) => [name, fromBinary]),
  ["Array", fromArray],
  ["Set", fromSet],
  ["Map", ({ data, options }) => fromEntries({ entries: [...data], options })],
  ["Object", fromObject],
  ["Boolean", ({ data }) => ({ BOOL: data.valueOf() })],
  ["Number", fromNumber],
  ["BigInt", ({ data }) => ({ N: data.toString() })],
  ["String", fromText],
]);

const hasConstructor = ({ data }) => data.constructor;

const isRecord = and(
  dataIs(isObject),
  or(not(hasConstructor), get("options.convertClassInstanceToMap")),
);

const convertOther = switchCase(
  dataIs(isUndefined),
  refuseUndefined,
  dataIs(isNull),
  toNull,
  // A class which extends Array
  dataIs(Array.isArray),
  fromArray,
  dataIs(isNumberValue),
  ({ data }) => data.toAttributeValue(),
  isRecord,
  fromObject,
  fail(
    ({ data }) =>
      `Unsupported type passed: ${data}. Pass options.convertClassInstanceToMap=true to marshall typeof object as map attribute.`,
  ),
);

// { data: "text", options } => { S: "text" }
const convert = (context) =>
  (CONVERTERS.get(typeOf(context.data)) ?? convertOther)(context);

// { M: { a: … } } => { a: … }
const unwrap = switchCase(
  get("options.convertTopLevelContainer"),
  get("attribute"),
  get("attribute.M"),
  get("attribute.M"),
  get("attribute.L"),
  get("attribute.L"),
  get("attribute"),
);

const refuseBigInt = fail(
  append(
    " can't be converted to BigInt. Set options.wrapNumbers to get string value.",
  ),
);

const toBigInt = tryCatch(BigInt, (...[, text]) => refuseBigInt(text));

const isLarge = and(isUnsafe, Number.isFinite);

const convertNumber = switchCase(pipe(Number, isLarge), toBigInt, Number);

const toNumber = switchCase(
  not(get("options.wrapNumbers")),
  dataIs(convertNumber),
  pipe(get("options.wrapNumbers"), isFunction),
  ({ data, options: { wrapNumbers } }) => wrapNumbers(data),
  dataIs(NumberValueImpl.from),
);

const toNatives =
  (toNative) =>
  ({ data, options }) =>
    data.map((item) => toNative({ data: item, options }));

const toSet = ({ data }) => new Set(data);

const dataOf = get("data");

const refuseWithoutValue = fail(
  ({ data }) => `No value defined: ${JSON.stringify(data)}`,
);

const WITHOUT_VALUE = Symbol("without value");

const NATIVES = new Map([
  [WITHOUT_VALUE, refuseWithoutValue],
  ["NULL", () => null],
  ["BOOL", dataIs(Boolean)],
  ["N", toNumber],
  ["B", dataOf],
  ["S", dataOf],
  ["L", (context) => toNatives(toNative)(context)],
  [
    "M",
    ({ data, options }) =>
      pipe(
        data,
        Object.entries,
        map(([key, item]) => [key, toNative({ data: item, options })]),
        Object.fromEntries,
      ),
  ],
  ["NS", (context) => new Set(toNatives(toNumber)(context))],
  ["BS", toSet],
  ["SS", toSet],
]);

const refuseType = fail(({ type }) => `Unsupported type passed: ${type}`);

const isDefined = not(isUndefined);

const hasValue = ([, value]) => isDefined(value);

const entryOf = (data) =>
  // eslint-disable-next-line riocuru/no-method-chain -- It runs for every value: the riocuru form makes unmarshall a sixth slower.
  Object.entries(data).find(hasValue) ?? [WITHOUT_VALUE, data];

const convertEntry = ({ entry: [type, data], options }) =>
  (NATIVES.get(type) ?? refuseType)({ type, data, options });

// { data: { S: "text" }, options } => "text"
const toNative = ({ data, options }) =>
  convertEntry({ entry: entryOf(data), options });

/* eslint-disable riocuru/no-multiple-params -- The API of the AWS SDK. */

// "text" => { S: "text" }
export const convertToAttr = (data, options) =>
  convert({ data, options: { ...options } });

// { a: 1 } => { a: { N: "1" } }, the item of a table
export const marshall = (data, options) =>
  unwrap({
    attribute: convertToAttr(data, options),
    options: { ...options },
  });

// { S: "text" } => "text"
export const convertToNative = (data, options) =>
  toNative({ data, options: { ...options } });

// { a: { N: "1" } } => { a: 1 }
export const unmarshall = (data, options) =>
  convertToNative(
    switchCase(
      () => options?.convertWithoutMapWrapper,
      data,
      () => ({ M: data }),
    )(),
    options,
  );
