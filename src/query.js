import {
  get,
  pipe,
  flatMap,
  filter,
  eq,
  isPlainObject,
  isEmpty,
  isString,
  not,
  or,
  reject,
  switchCase,
  and,
  size,
  when,
  prepend,
  map,
  callProp,
} from "riocuru";

// Smithy structures, lists and maps use different AWS Query paths.
export const isList = and(Array.isArray, eq(size, 1));

export const missing = (value) => value == null;

const utf8 = (text) => new TextEncoder().encode(text);

const expected = (what) => (path) => () =>
  pipe(
    path,
    when(isEmpty, "the input"),
    prepend("Expected " + what + " for "),
    (message) => reject(new TypeError(message)),
  );

export const expectedValue = expected("a value");

export const expectedList = expected("a list");

const expectedBinary = expected("a string or binary data");

export const expectedDate = expected("a valid Date");

export const isDate = and(
  (value) => value instanceof Date,
  not(pipe(callProp("getTime"), Number.isNaN)),
);

export const timestamp = (path) =>
  switchCase(isDate, callProp("toISOString"), expectedDate(path));

const isBinary = or(
  ArrayBuffer.isView,
  (value) => value instanceof ArrayBuffer,
);

const copyBytes = switchCase(
  ArrayBuffer.isView,
  ({ buffer, byteOffset, byteLength }) =>
    new Uint8Array(buffer, byteOffset, byteLength),
  (data) => new Uint8Array(data),
);

export const toBytes = (path) =>
  switchCase(isString, utf8, isBinary, copyBytes, expectedBinary(path));

export const binary = (path) => pipe(toBytes(path), callProp("toBase64"));

export const field = ([label, type]) =>
  pipe(label, callProp("split", /:(.*)/), ([key, name = key]) => ({
    key,
    name,
    type,
  }));

const EC2_SEPARATOR = ".";

const fields = ({ shape, path = "", separator }) =>
  switchCase(
    missing,
    expectedValue(path),
    () => isList(shape),
    switchCase(
      not(Array.isArray),
      expectedList(path),
      isEmpty,
      // EC2 has no empty list, the other services do: "Tags="
      switchCase(eq(EC2_SEPARATOR, separator), [], [[path, ""]]),
      flatMap((value, i) =>
        pipe(
          value,
          fields({
            shape: shape[0],
            separator,
            path: path + separator + (i + 1),
          }),
        ),
      ),
    ),
    () => Array.isArray(shape),
    pipe(
      Object.entries,
      filter(([, value]) => value != null),
      flatMap((entry, i) =>
        pipe(
          entry,
          ([key, value]) => ({ [shape[0]]: key, [shape[1]]: value }),
          fields({
            separator,
            shape: { [shape[0]]: 0, [shape[1]]: shape[2] },
            path: path + ".entry." + (i + 1),
          }),
        ),
      ),
    ),
    () => isPlainObject(shape),
    (input) =>
      pipe(
        shape,
        Object.entries,
        map(field),
        filter(({ key }) => input[key] != null),
        flatMap(({ key, name, type }) =>
          pipe(
            input,
            get([key]),
            fields({
              shape: type,
              separator,
              path: pipe(
                name,
                when(() => path, prepend(path + ".")),
              ),
            }),
          ),
        ),
      ),
    pipe(
      when(() => pipe(shape, eq(4)), binary(path)),
      when(() => pipe(shape, eq(3)), timestamp(path)),
      (value) => [[path, value]],
    ),
  );

export const encode = ({ action, version, shape, input, ec2Query }) =>
  pipe(
    input,
    fields({
      shape,
      separator: pipe(ec2Query, switchCase(Boolean, EC2_SEPARATOR, ".member.")),
    }),
    prepend([
      ["Action", action],
      ["Version", version],
    ]),
    (pairs) => new URLSearchParams(pairs).toString(),
  );
