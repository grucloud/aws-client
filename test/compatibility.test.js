import assert from "node:assert/strict";
import { test, beforeEach } from "node:test";
import { CreateHubCommand } from "@aws-sdk/client-sagemaker";
import { pipe, get, join, assign } from "riocuru";
import {
  sharedActions,
  sharedOperation,
  compareShared,
  sharedDiagnostics,
} from "./compatibility.js";

// Keep synthetic gaps out of the actual SDK report.
beforeEach((context) => context.mock.method(console, "warn", () => undefined));

const sdk = { CreateHubCommand };
const operation = [
  { HubName: 0, Tags: [{ Key: 0, Value: 0, FutureTag: 0 }], FutureInput: 0 },
  { HubArn: 0, FutureOutput: 0 },
];
const common = [{ HubName: 0, Tags: [{ Key: 0, Value: 0 }] }, { HubArn: 0 }];
const options = { sdk, action: "CreateHub", operation };
const expect = (expected) => (actual) => assert.deepEqual(actual, expected);

test("additional local commands are advisory", () =>
  pipe(
    { CreateHub: operation, FutureAction: operation },
    sharedActions(sdk),
    expect(["CreateHub"]),
  ));

test("missing local commands still fail", () =>
  assert.throws(
    () => sharedActions(sdk)({}),
    /Missing local operation CreateHub/,
  ));

test("retry uses shared input, nested members and output without mutating the model", () =>
  pipe(options, assign({ compare: () => expect(common) }), compareShared, () =>
    assert.equal(operation[0].FutureInput, 0),
  ));

test("new fields cannot hide a mismatch on a shared field", () =>
  assert.throws(
    () =>
      compareShared({ ...options, compare: pipe(get("0.HubName"), expect(1)) }),
    assert.AssertionError,
  ));

test("transport failures are never retried as schema gaps", () =>
  assert.rejects(
    () =>
      compareShared({
        ...options,
        compare: () => assert.fail(new TypeError("transport")),
      }),
    TypeError,
  ));

test("REST comparison keeps the HTTP route and payload metadata", () =>
  pipe(
    operation,
    ([input, output]) => ({
      Command: CreateHubCommand,
      operation: {
        http: ["POST", "/hubs"],
        input: { body: input },
        output: { body: output, status: "Status" },
      },
    }),
    sharedOperation,
    expect({
      http: ["POST", "/hubs"],
      input: { body: common[0] },
      output: { body: common[1], status: "Status" },
    }),
  ));

const diagnostic = `fixture.ts(1,2): error TS2694: Namespace '"/repo/node_modules/@aws-sdk/client-demo/dist-types/index"' has no exported member 'FutureType'.`;
const mismatch =
  "fixture.ts(2,3): error TS2344: Type does not satisfy the constraint.";
const localError = diagnostic.replace("@aws-sdk", "@grucloud");
test("only missing official exports are advisory", () =>
  pipe(
    [diagnostic, mismatch, localError],
    join("\n"),
    sharedDiagnostics,
    expect(`${mismatch}\n${localError}`),
  ));
