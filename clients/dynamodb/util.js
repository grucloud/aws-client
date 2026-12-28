/* eslint-disable riocuru/prefer-get, riocuru/no-imperative-control-flow, riocuru/no-strict-equality, riocuru/no-logical-operators, riocuru/no-ternary, riocuru/no-block-arrow, riocuru/no-class, riocuru/no-multiple-params, riocuru/no-typeof, riocuru/no-inline-call-argument -- The API of the AWS SDK, which throws. It runs for each value of each item. */
import { callProp, get, identity, isEmpty, map } from "riocuru";

// The values of JavaScript and the ones of DynamoDB, { S: "text" }, as @aws-sdk/util-dynamodb
// converts them, with the same errors.

const isUnsafe = (value) =>
  value > Number.MAX_SAFE_INTEGER || value < Number.MIN_SAFE_INTEGER;

// A number which JavaScript would round
export class NumberValueImpl {
  constructor(value) {
    this.value = String(
      typeof value === "object" && "N" in value ? value.N : value,
    );
    const number = value.valueOf();
    if (
      typeof number === "number" &&
      (isUnsafe(number) || Number.isNaN(number))
    ) {
      throw new Error(
        `NumberValue should not be initialized with an imprecise number=${number}. Use a string instead.`,
      );
    }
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

const BINARY = new Set([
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
]);

// Not with get, which reads the entries of a Map
const typeOf = (data) => data?.constructor?.name;

const isBinary = (data) => BINARY.has(typeOf(data));

const toNull = () => ({ NULL: true });

const checkDefined = (data) => {
  if (data === undefined) {
    throw new Error(
      "Pass options.removeUndefinedValues=true to remove undefined values from map/array/set.",
    );
  }
};

const checkNumber = ({ data, options }) => {
  const number = Number(data);
  if (Number.isNaN(data.valueOf()) || Math.abs(number) === Infinity) {
    throw new Error(`Special numeric value ${data} is not allowed`);
  }
  if (!options.allowImpreciseNumbers && isUnsafe(number)) {
    const [comparison, limit] =
      number > 0 ? ["greater", "MAX"] : ["lesser", "MIN"];
    throw new Error(
      `Number ${data} is ${comparison} than Number.${limit}_SAFE_INTEGER. Use NumberValue from @grucloud/aws-client-dynamodb/document.`,
    );
  }
};

const fromNumber = ({ data, options }) => {
  const N = data.toString();
  checkNumber({ data, options });
  return { N };
};

const isKept =
  ({ removeUndefinedValues }) =>
  (value) =>
    typeof value !== "function" &&
    (value !== undefined || !removeUndefinedValues);

const fromArray = ({ data, options }) => ({
  L: data.filter(isKept(options)).map((item) => convertToAttr(item, options)),
});

const fromEntries = ({ entries, options }) => {
  const keep = isKept(options);
  return {
    M: Object.fromEntries(
      entries
        .filter(([, value]) => keep(value))
        .map(([key, value]) => [key, convertToAttr(value, options)]),
    ),
  };
};

// With the inherited fields, as the AWS SDK does
const entriesOf = (data) => {
  const entries = [];
  for (const key in data) entries.push([key, data[key]]);
  return entries;
};

const fromObject = ({ data, options }) =>
  fromEntries({ entries: entriesOf(data), options });

// Not with String, which would send null as the text "null"
const toTexts = map(callProp("toString"));

// The first value gives the type of the set.
const fromValues = ({ values, options }) => {
  const [first] = values;
  if (first instanceof NumberValueImpl) return { NS: toTexts(values) };
  if (typeof first === "number") {
    return { NS: values.map((data) => fromNumber({ data, options }).N) };
  }
  if (typeof first === "bigint") return { NS: toTexts(values) };
  if (typeof first === "string") return { SS: toTexts(values) };
  if (isBinary(first)) return { BS: values };
  throw new Error(
    "Only Number Set (NS), Binary Set (BS) or String Set (SS) are allowed.",
  );
};

const fromSet = ({ data, options }) => {
  const values = [...data].filter(
    (value) => value !== undefined || !options.removeUndefinedValues,
  );
  values.forEach(checkDefined);
  if (values.length) return fromValues({ values, options });
  if (options.convertEmptyValues) return toNull();
  throw new Error("Pass a non-empty set, or options.convertEmptyValues=true.");
};

const fromSized =
  (type) =>
  ({ data, options }) =>
    isEmpty(data) && options.convertEmptyValues
      ? toNull()
      : { [type]: type === "S" ? data.toString() : data };

const fromBinary = fromSized("B");

const CONVERTERS = {
  Array: fromArray,
  Set: fromSet,
  Map: ({ data, options }) => fromEntries({ entries: [...data], options }),
  Object: fromObject,
  Boolean: ({ data }) => ({ BOOL: data.valueOf() }),
  Number: fromNumber,
  BigInt: ({ data }) => ({ N: data.toString() }),
  String: fromSized("S"),
};

const converterOf = ({ data, options }) => {
  if (Array.isArray(data)) return fromArray;
  if (data instanceof NumberValueImpl) return () => data.toAttributeValue();
  if (isBinary(data)) return fromBinary;
  const type = typeOf(data);
  if (type && Object.hasOwn(CONVERTERS, type)) return CONVERTERS[type];
  const isObject = typeof data === "object";
  return isObject && (!data.constructor || options.convertClassInstanceToMap)
    ? fromObject
    : undefined;
};

// "text" => { S: "text" }
export const convertToAttr = (data, options) => {
  checkDefined(data);
  if (data === null) return toNull();
  const context = { data, options: options ?? {} };
  const converter = converterOf(context);
  if (!converter) {
    throw new Error(
      `Unsupported type passed: ${data}. Pass options.convertClassInstanceToMap=true to marshall typeof object as map attribute.`,
    );
  }
  return converter(context);
};

// { a: 1 } => { a: { N: "1" } }, the item of a table
export const marshall = (data, options) => {
  const attribute = convertToAttr(data, options);
  return options?.convertTopLevelContainer
    ? attribute
    : (attribute.M ?? attribute.L ?? attribute);
};

const toBigInt = (text) => {
  try {
    return BigInt(text);
  } catch {
    throw new Error(
      `${text} can't be converted to BigInt. Set options.wrapNumbers to get string value.`,
    );
  }
};

const toNumber = (text, { wrapNumbers }) => {
  if (typeof wrapNumbers === "function") return wrapNumbers(text);
  if (wrapNumbers) return NumberValueImpl.from(text);
  const number = Number(text);
  return isUnsafe(number) && Number.isFinite(number) ? toBigInt(text) : number;
};

const NATIVES = {
  NULL: () => null,
  BOOL: Boolean,
  N: toNumber,
  B: identity,
  S: identity,
  L: (list, options) => list.map((item) => convertToNative(item, options)),
  M: (map, options) =>
    Object.fromEntries(
      Object.entries(map).map(([key, value]) => [
        key,
        convertToNative(value, options),
      ]),
    ),
  NS: (list, options) => new Set(list.map((item) => toNumber(item, options))),
  BS: (list) => new Set(list),
  SS: (list) => new Set(list),
};

// { S: "text" } => "text"
export const convertToNative = (data, options) => {
  const entry = Object.entries(data).find(([, value]) => value !== undefined);
  if (!entry) throw new Error(`No value defined: ${JSON.stringify(data)}`);
  const [type, value] = entry;
  if (!Object.hasOwn(NATIVES, type)) {
    throw new Error(`Unsupported type passed: ${type}`);
  }
  return NATIVES[type](value, options ?? {});
};

// { a: { N: "1" } } => { a: 1 }
export const unmarshall = (data, options) =>
  convertToNative(
    options?.convertWithoutMapWrapper ? data : { M: data },
    options,
  );
