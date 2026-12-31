import assert from "node:assert/strict";
import { test } from "node:test";
import { pipe, prepend } from "riocuru";
import { compact } from "../compact.js";
import { operationsSource } from "../compileOperations.js";

const tags = [{ "Key:key": 0, Value: 0 }];
const output = { ResourceTags: tags, Enabled: 2 };
const operations = {
  Get: [{ Id: 0 }, output],
  Update: [{ Tags: tags }, output],
};

const importSource = pipe(
  encodeURIComponent,
  prepend("data:text/javascript,"),
  (url) => import(url),
);

test("the generated operations have their complete shapes", () =>
  pipe(
    { version: "1", operations, v3: { tokens: { Update: "ClientToken" } } },
    compact,
    operationsSource("test"),
    importSource,
    ({ model, Get, Update }) =>
      assert.deepEqual(
        { model, Get, Update },
        {
          model: { version: "1" },
          Get: { service: "test", action: "Get", schema: operations.Get },
          Update: {
            service: "test",
            action: "Update",
            token: "ClientToken",
            schema: operations.Update,
          },
        },
      ),
  ));

test("reject invalid operation identifiers before writing JavaScript", () =>
  assert.throws(
    () =>
      operationsSource("test")({ operations: { "Invalid-name": [{}, {}] } }),
    /Invalid operation name/,
  ));
