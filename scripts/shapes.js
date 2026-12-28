import { all, callProp, eq, get, objOf, pipe, switchCase } from "riocuru";

export const type = (name) => eq(get("type"), name);

export const wire = (fallback) =>
  get(["traits", "smithy.api#xmlName"], fallback);

export const isJsonString = eq(
  get(["traits", "smithy.api#mediaType"]),
  "application/json",
);

export const scalar = {
  string: 0,
  enum: 0,
  // Any JSON value
  document: 0,
  integer: 1,
  intEnum: 1,
  long: 1,
  float: 1,
  double: 1,
  boolean: 2,
  timestamp: 3,
  blob: 4,
};

// smithy.api#String is a string. smithy.api#Unit is a structure without members.
export const builtIn = pipe(
  callProp("replace", "smithy.api#", ""),
  callProp("toLowerCase"),
  switchCase(
    eq("unit"),
    () => ({ type: "structure", members: {} }),
    objOf("type"),
  ),
);

// A member => the arguments of findShape
export const targetOf = ({ shapes }) =>
  all({ shapes: () => shapes, target: get("target") });

export const findShape = ({ shapes, target }) =>
  shapes[target] ?? builtIn(target);

const capitalize = pipe(callProp("trim"), callProp("toUpperCase"));

// "Elastic Load Balancing v2" => ElasticLoadBalancingV2, in the names of the classes
export const toClassName = callProp("replace", /(^| )./g, (letter) =>
  capitalize(letter),
);

export const DATE_TIME = 5;

export const HTTP_DATE = 6;

// The structure which contains the field, in JSON only. 8 is the one which contains this
// structure, and so on.
export const SELF = 7;

export const jsonName = (fallback) =>
  get(["traits", "smithy.api#jsonName"], fallback);
