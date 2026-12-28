import {
  callProp,
  get,
  isEmpty,
  map,
  or,
  pipe,
  reject,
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

const labelText = (input) => (name) =>
  pipe(
    input,
    get([name]),
    unless(missing, String),
    checkLabel(name),
    encodeUri,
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
