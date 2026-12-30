import assert from "node:assert/strict";
import { pipe, tap, get, includes } from "riocuru";

export const config = {
  region: "eu-west-1",
  credentials: { accessKeyId: "TEST", secretAccessKey: "secret" },
};

export const withLibrary = (context) => (library) => ({ ...context, library });

export const expect = (expected) => (value) =>
  assert.deepEqual(value, expected);

export const mock =
  ({ host, scope, params, xml }) =>
  (...args) =>
    pipe(
      args,
      tap(([url]) => assert.equal(url.host, host)),
      get(1),
      tap(pipe(get("headers.authorization"), includes(scope), assert.ok)),
      get("body"),
      (body) => new URLSearchParams(body),
      Object.fromEntries,
      expect(params),
      () => new Response(xml),
    );
