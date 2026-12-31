import assert from "node:assert/strict";
import test from "node:test";
import {
  CreateSecret,
  ListSecrets,
  secretsManager,
} from "@grucloud/aws-client-secrets-manager";
import { callProp, applyTo, pipe, tap } from "riocuru";

const input = Object.freeze({ Name: "example" });
const explicit = Object.freeze({
  Name: "example",
  ClientRequestToken: "provided",
});
const client = (requests) =>
  secretsManager({
    region: "us-east-1",
    credentials: { accessKeyId: "test", secretAccessKey: "test" },
    fetch: pipe(
      (...[, request]) => JSON.parse(request.body),
      tap(requests.push.bind(requests)),
      () => new Response("{}"),
    ),
  });

test(
  "native calls generate independent UUIDs and leave explicit tokens and unrelated operations alone",
  pipe(
    () => [],
    (requests) =>
      pipe(
        () => client(requests),
        tap((send) => send(CreateSecret, input)),
        tap((send) => send(CreateSecret, input)),
        tap((send) => send(CreateSecret, explicit)),
        tap(applyTo(ListSecrets)),
        () => {
          assert.match(requests[0].ClientRequestToken, /^[a-f0-9-]{36}$/);
          assert.match(requests[1].ClientRequestToken, /^[a-f0-9-]{36}$/);
          assert.notEqual(
            requests[0].ClientRequestToken,
            requests[1].ClientRequestToken,
          );
          assert.deepEqual(requests[2], explicit);
          assert.deepEqual(requests[3], {});
        },
      )(),
  ),
);

test(
  "each prepared request is lazy and keeps one token across retries",
  pipe(
    () => [],
    (requests) =>
      pipe(
        () => client(requests),
        callProp("prepare", CreateSecret, input),
        tap(() => assert.equal(requests.length, 0)),
        tap(applyTo()),
        tap(applyTo()),
        () => {
          assert.equal(requests.length, 2);
          assert.match(requests[0].ClientRequestToken, /^[a-f0-9-]{36}$/);
          assert.deepEqual(requests[0], requests[1]);
        },
      )(),
  ),
);
