import assert from "node:assert/strict";
import { test } from "node:test";
import { forEach, pipe } from "riocuru";
import { increase, isVersion, satisfies } from "../version.js";

test("increase", () =>
  pipe(
    [
      ["v0.3.1", "major", "1.0.0"],
      ["0.3.1", "minor", "0.4.0"],
      ["0.3.9", "patch", "0.3.10"],
    ],
    forEach(([version, kind, expected]) =>
      assert.equal(increase({ version, kind }), expected),
    ),
  ));

test("isVersion", () =>
  pipe(
    [
      ["v0.3.1", true],
      ["10.0.12", true],
      ["1.2", false],
      ["1.2.3-beta.1", false],
      ["", false],
    ],
    forEach(([text, expected]) => assert.equal(isVersion(text), expected)),
  ));

test("satisfies", () =>
  pipe(
    [
      ["1.10.0", "^1.9.0", true],
      ["1.8.9", "^1.9.0", false],
      ["2.0.0", "^1.9.0", false],
      ["0.2.10", "^0.2.9", true],
      ["0.3.0", "^0.2.9", false],
      ["0.0.3", "^0.0.3", true],
      ["0.0.4", "^0.0.3", false],
      ["0.2.4", "^0.1.0 || ^0.2.0", true],
      ["0.3.0", "^0.1.0 || ^0.2.0", false],
    ],
    forEach(([version, range, expected]) =>
      assert.equal(satisfies({ version, range }), expected, version + range),
    ),
  ));

test("another range or version is an error", () =>
  pipe(
    ["~1.0.0", "1.0.0", "^1.0", "^1.0.0-beta.1"],
    forEach((range) =>
      assert.throws(() => satisfies({ version: "1.0.0", range }), {
        message: /^(Unsupported range|Invalid version) /,
      }),
    ),
  ));
