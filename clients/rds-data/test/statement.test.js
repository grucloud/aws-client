import test from "node:test";
import { get, pipe, tap } from "riocuru";
import { rdsData, ExecuteStatement } from "@grucloud/aws-client-rds-data";
import { config, expect } from "../../../test/mock.js";

const input = {
  resourceArn: "cluster",
  secretArn: "secret",
  sql: "select :payload",
  parameters: [
    { name: "payload", value: { blobValue: Uint8Array.of(0, 255) } },
  ],
};

const rows = (blobValue) => [
  [
    { blobValue },
    { isNull: true },
    { arrayValue: { arrayValues: [{ longValues: [1, 2] }] } },
  ],
];

const reply = { records: rows("AP8=") };

const send = rdsData({
  ...config,
  fetch: (...[, request]) =>
    pipe(
      request,
      get("body"),
      JSON.parse,
      tap(
        expect({
          ...input,
          parameters: [{ name: "payload", value: { blobValue: "AP8=" } }],
        }),
      ),
      () => Response.json(reply),
    ),
});

test(
  "ExecuteStatement handles binary parameters, nulls and nested arrays",
  pipe(
    () => send(ExecuteStatement, input),
    get("records"),
    expect(rows(Uint8Array.of(0, 255))),
  ),
);
