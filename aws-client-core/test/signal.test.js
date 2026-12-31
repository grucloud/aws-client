import "../../test/fakeAwsEnv.js";
import assert from "node:assert/strict";
import { getEventListeners, once } from "node:events";
import { describe, test } from "node:test";
import { all, assign, forEach, get, pipe, reject, tap, unless } from "riocuru";
import * as s3 from "@grucloud/aws-client-s3/v3";
import * as sns from "@grucloud/aws-client-sns/v3";
import { toSignal } from "../signal.js";
import { config, expect } from "../../test/mock.js";

// The signals that the AWS SDK accepts, besides the one of the platform

const mark = ({ signal, reason }) => {
  signal.aborted = true;
  signal.reason = reason;
};

// { aborted, onabort }
const createPlain = pipe(
  () => ({ signal: { aborted: false, onabort: null } }),
  assign({
    abort:
      ({ signal }) =>
      (reason) =>
        pipe({ signal, reason }, tap(mark), () => signal.onabort?.()),
  }),
);

// The one of a package such as abort-controller
const createPackage = pipe(
  () => ({ signal: new EventTarget() }),
  assign({
    abort:
      ({ signal }) =>
      (reason) =>
        pipe({ signal, reason }, tap(mark), () =>
          signal.dispatchEvent(new Event("abort")),
        ),
  }),
);

const SIGNALS = { plain: createPlain, package: createPackage };

// It never answers, but fails once it is aborted.
const requestHandler = {
  handle: (...[, { abortSignal }]) =>
    pipe(
      abortSignal,
      unless(get("aborted"), (signal) => once(signal, "abort")),
      () => reject(new Error("the error of the handler")),
    ),
};

const OPTIONS = { ...config, requestHandler };

const CALLS = {
  "a request": ({ signal }) =>
    new sns.SNS(OPTIONS).listTopics({}, { abortSignal: signal }),
  "a waiter": ({ signal }) =>
    s3.waitUntilBucketExists(
      {
        client: new s3.S3Client(OPTIONS),
        maxWaitTime: 60,
        abortSignal: signal,
      },
      { Bucket: "b" },
    ),
};

const abortSoon = ({ abort }) => {
  setImmediate(abort, new Error("mine"));
};

const abortNow = ({ abort }) => abort(new Error("mine"));

const isCancelled = (call) => (context) =>
  assert.rejects(call(context), { name: "AbortError" });

const toNative = pipe(get("signal"), toSignal);

const testSignal = ([kind, create]) =>
  describe(`a signal: ${kind}`, () => {
    pipe(
      CALLS,
      Object.entries,
      forEach(([name, call]) =>
        test(
          `cancels ${name}`,
          pipe(
            () => [abortNow, abortSoon],
            forEach((abort) => pipe({}, create, tap(abort), isCancelled(call))),
          ),
        ),
      ),
    );

    test(
      "has one signal of the platform for all its requests",
      pipe(
        create,
        all({ first: toNative, second: toNative }),
        ({ first, second }) => assert.equal(first, second),
      ),
    );
  });

pipe(SIGNALS, Object.entries, forEach(testSignal));

test("the reason is the cause of the error, as with the AWS SDK", () =>
  assert.rejects(pipe({}, createPlain, tap(abortSoon), CALLS["a request"]), {
    name: "AbortError",
    message: "Request aborted",
    cause: new Error("mine"),
  }));

const abortWithText = ({ abort }) => abort("stop");

test("a text is the message of the error, as with the AWS SDK", () =>
  assert.rejects(
    pipe({}, createPlain, tap(abortWithText), CALLS["a request"]),
    { name: "AbortError", message: "stop" },
  ));

test(
  "the signal of a package gets a single listener",
  pipe(
    createPackage,
    tap(toNative),
    tap(toNative),
    ({ signal }) => getEventListeners(signal, "abort").length,
    expect(1),
  ),
);
