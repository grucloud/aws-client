import assert from "node:assert/strict";
import { test } from "node:test";
import { pipe, map, all, append } from "riocuru";
import { clients, readText, select } from "../schema.js";
import { operationsSource } from "../operations.js";

const read = pipe((name) => new URL(name, clients), readText("utf8"));

const checkService = ({ service }) =>
  pipe(
    service,
    all({
      expected: pipe(append("/operations.js"), read),
      compiled: pipe(
        (name) => name + "/" + name + ".json",
        read,
        JSON.parse,
        operationsSource(service),
      ),
    }),
    ({ expected, compiled }) =>
      assert.equal(compiled, expected, service + " exports are out of date"),
  );

test("generated operation exports match the compact schema for every service", () =>
  pipe([], select, map(checkService)));

test("reject invalid operation identifiers before writing JavaScript", () =>
  assert.throws(
    () =>
      operationsSource("test")({ operations: { "Invalid-name": [{}, {}] } }),
    /Invalid operation name/,
  ));
