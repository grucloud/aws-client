import assert from "node:assert/strict";
import {
  all,
  and,
  callProp,
  first,
  get,
  identity,
  join,
  gt,
  map,
  not,
  pipe,
  replace,
  slice,
  some,
  split,
  switchCase,
  tap,
} from "riocuru";

// The versions of our packages, x.y.z without a prerelease, and their ranges, ^x.y.z || ^x.y.z

const VERSION = /^v?\d+\.\d+\.\d+$/;

export const isVersion = (text) => VERSION.test(text);

// "v0.3.1" => [0, 3, 1]
const toParts = pipe(
  tap((text) => assert(isVersion(text), "Invalid version " + text)),
  replace("v", ""),
  split("."),
  map(Number),
);

const NEXT = {
  major: ([major]) => [major + 1, 0, 0],
  minor: ([major, minor]) => [major, minor + 1, 0],
  patch: ([major, minor, patch]) => [major, minor, patch + 1],
};

// { version: "v0.3.1", kind: "minor" } => "0.4.0"
export const increase = ({ version, kind }) =>
  pipe(version, toParts, NEXT[kind], join("."));

// The first number which is not 0 cannot change: ^1.2.3, ^0.2.3 and ^0.0.3
const fixedKind = pipe(
  toParts,
  switchCase(first, "major", get(1), "minor", "patch"),
);

// "0.9.0" is before "0.10.0".
const isBefore = ({ version, limit }) =>
  pipe(
    version,
    callProp("localeCompare", limit, "en", { numeric: true }),
    gt(0),
  );

// "^0.2.0" => { from: "0.2.0", to: "0.3.0" }
const toLimits = pipe(
  tap((range) => assert(range.startsWith("^"), "Unsupported range " + range)),
  slice(1),
  all({
    from: identity,
    to: pipe(all({ version: identity, kind: fixedKind }), increase),
  }),
);

const isInRange = (version) =>
  pipe(
    toLimits,
    and(
      not(({ from }) => isBefore({ version, limit: from })),
      ({ to }) => isBefore({ version, limit: to }),
    ),
  );

// { version: "0.2.4", range: "^0.1.0 || ^0.2.0" } => true
export const satisfies = ({ version, range }) =>
  pipe(range, split(" || "), some(isInRange(version)));
