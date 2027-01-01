import {
  dropLast,
  get,
  isEmpty,
  map,
  or,
  pipe,
  reject,
  switchCase,
  unless,
  when,
  endsWith,
  join,
  split,
  isNil,
} from "riocuru";
import { encodeUri } from "./sign.js";

// The path of an operation of the REST protocols, with the fields of the input

// A URL cannot have these segments: the request would be for another path.
export const isDots = (segment) => /^\.{1,2}$/.test(segment);

// Without its name, DeleteFunction would be for another path.
const checkLabel = (name) =>
  when(or(isNil, isEmpty, isDots), () =>
    reject(new TypeError(`Expected a value for ${name}`)),
  );

const encodeGreedy = pipe(
  split("/"),
  map(encodeUri),
  join("/"),
);

const labelText = (input) => (raw) =>
  pipe(raw, endsWith("+"), (isGreedy) =>
    pipe(
      raw,
      when(() => isGreedy, dropLast(1)),
      (name) =>
        pipe(
          input,
          get([name]),
          unless(isNil, String),
          checkLabel(name),
          switchCase(() => isGreedy, encodeGreedy, encodeUri),
        ),
    ),
  );

// { operation, input } => the path
export const toPath = ({ operation, input }) =>
  pipe(
    operation,
    get("http.1"),
    // "/functions/{FunctionName}" => ["/functions/", "FunctionName", ""]
    split(/[{}]/),
    map((...[text, index]) =>
      pipe(
        text,
        when(() => index % 2, labelText(input)),
      ),
    ),
    join(""),
  );
