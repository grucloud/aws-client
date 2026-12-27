import assert from "node:assert/strict";
import test from "node:test";
import { forEach, pipe } from "riocuru";
import { toSource } from "../jmespath.js";

const EXPRESSIONS = {
  "Table.Status": "(x) => x.Table.Status",
  "a[].b[].c.d":
    "(x) => x.a.flat().map((x1) => x1.b).flat().map((x2) => x2.c.d)",
  "a[][]": "(x) => x.a.flat().flat()",
  "length(a[]) > `0`": "(x) => x.a.flat().length > 0",
  "length(a[?!(b == 'c' || d != `1`)]) == `0`":
    '(x) => x.a.filter((x1) => !((x1.b === "c" || x1.d !== 1))).length === 0',
  "a && (b)": "(x) => x.a && (x.b)",
};

test("an expression becomes a function", () =>
  pipe(
    EXPRESSIONS,
    Object.entries,
    forEach(([text, source]) => assert.equal(toSource(text), source)),
  ));

test("the other expressions are refused", () =>
  pipe(
    ["a[0]", "sum(a)", "a.", "(a", "> a", "a b"],
    forEach((text) => assert.throws(() => toSource(text), Error)),
  ));
