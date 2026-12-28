import { Readable } from "node:stream";
import test from "node:test";
import assert from "node:assert/strict";
import { callProp, get, pipe, tap } from "riocuru";
import {
  AthenaClient,
  GetQueryResultStreamCommand,
} from "@grucloud/aws-client-athena/v3";
import { config, expect } from "../../../test/mock.js";

const command = new GetQueryResultStreamCommand({ QueryExecutionId: "query" });

const readResult = pipe(
  (body) => new AthenaClient({ ...config, fetch: () => new Response(body) }),
  callProp("send", command),
  get("Body"),
  tap((stream) => assert.ok(stream instanceof Readable)),
  callProp("transformToString"),
);

test("Athena v3 exposes query results as a readable stream", () =>
  pipe("result", readResult, expect("result")));

test("Athena v3 exposes an empty stream for a response without a body", () =>
  pipe(null, readResult, expect("")));
