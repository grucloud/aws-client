import {
  callProp,
  get,
  isEmpty,
  map,
  or,
  pipe,
  reject,
  switchCase,
  unless,
  when,
} from "riocuru";
import { missing } from "./query.js";
import { encodeUri } from "./sign.js";

// The path of an operation of the REST protocols, with the fields of the input

// A URL cannot have these segments: the request would be for another path.
export const isDots = (segment) => /^\.{1,2}$/.test(segment);

// Without its name, DeleteFunction would be for another path.
const checkLabel = (name) =>
  when(or(missing, isEmpty, isDots), () =>
    reject(new TypeError(`Expected a value for ${name}`)),
  );

const encodeGreedy = pipe(
  callProp("split", "/"),
  map(encodeUri),
  callProp("join", "/"),
);

const labelText = (input) => (raw) =>
  pipe(raw, callProp("endsWith", "+"), (isGreedy) =>
    pipe(
      raw,
      when(() => isGreedy, callProp("slice", 0, -1)),
      (name) =>
        pipe(
          input,
          get([name]),
          unless(missing, String),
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
    callProp("split", /[{}]/),
    map((...[text, index]) =>
      pipe(
        text,
        when(() => index % 2, labelText(input)),
      ),
    ),
    callProp("join", ""),
  );
