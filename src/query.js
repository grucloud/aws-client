import {
  pipe,
  flatMap,
  filter,
  eq,
  isPlainObject,
  isEmpty,
  switchCase,
  and,
  size,
  when,
  prepend,
  map,
  callProp,
} from "riocuru";

// Smithy structures, lists and maps use different AWS Query paths.
const list = and(Array.isArray, eq(size, 1));

const binary = (value) => new Uint8Array(value).toBase64();

export const field = ([label, type]) =>
  pipe(label, callProp("split", ":"), ([key, name = key]) => ({
    key,
    name,
    type,
  }));

const fields = ({ shape, path = "", separator }) =>
  switchCase(
    () => list(shape),
    switchCase(
      isEmpty,
      () => [[path, ""]],
      flatMap((value, i) =>
        fields({
          shape: shape[0],
          separator,
          path: path + separator + (i + 1),
        })(value),
      ),
    ),
    () => Array.isArray(shape),
    pipe(
      Object.entries,
      flatMap(([key, value], i) =>
        fields({
          separator,
          shape: { [shape[0]]: 0, [shape[1]]: shape[2] },
          path: path + ".entry." + (i + 1),
        })({ [shape[0]]: key, [shape[1]]: value }),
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
          fields({
            shape: type,
            separator,
            path: pipe(
              name,
              when(() => path, prepend(path + ".")),
            ),
          })(input[key]),
        ),
      ),
    (value) => [
      [
        path,
        pipe(
          value,
          when(() => pipe(shape, eq(4)), binary),
          when(() => pipe(shape, eq(3)), callProp("toISOString")),
        ),
      ],
    ],
  );

export const encode = ({ action, version, shape, input, ec2Query }) =>
  new URLSearchParams([
    ["Action", action],
    ["Version", version],
    ...fields({
      shape,
      separator: pipe(ec2Query, switchCase(Boolean, ".", ".member.")),
    })(input),
  ]).toString();
