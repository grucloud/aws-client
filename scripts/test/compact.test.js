import assert from "node:assert/strict";
import { test } from "node:test";
import { pipe, tap } from "riocuru";
import { operationOf } from "../../aws-client-core/schema.js";
import { compact } from "../compact.js";

const tags = [{ Key: 0, Value: 0 }];
const output = { ResourceTags: tags, Enabled: 2 };
const operations = {
  Get: [{ Id: 0 }, output],
  Update: [{ Tags: tags }, output],
  List: [{ Ids: [0] }, { Names: [0] }],
};

test("share nested shapes and keep short lists inline", () =>
  pipe(
    { operations },
    compact,
    tap((model) =>
      assert.deepEqual(model, {
        operations: {
          Get: [{ Id: 0 }, -2],
          Update: [{ Tags: -1 }, -2],
          List: operations.List,
        },
        shapes: [tags, { ResourceTags: -1, Enabled: 2 }],
      }),
    ),
    JSON.stringify,
    JSON.parse,
    operationOf,
    tap((lookup) => assert.deepEqual(lookup("Update"), operations.Update)),
    tap((lookup) => assert.strictEqual(lookup("Get")[1], lookup("Update")[1])),
    tap((lookup) => assert.strictEqual(lookup("Get"), lookup("Get"))),
  ));

test("read an inline operation from a schema without references", () =>
  assert.deepEqual(operationOf({ operations })("Get"), operations.Get));
