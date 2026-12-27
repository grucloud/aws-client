import "../../test/fakeAwsEnv.js";
import assert from "node:assert/strict";
import { once } from "node:events";
import { describe, mock, test } from "node:test";
import { get, map, noop, pipe, reject, tap, tryCatch } from "riocuru";
import * as sdk from "@aws-sdk/client-sns";
import * as sns from "@grucloud/aws-client-sns/v3";
import { config, expect } from "../../test/mock.js";

const TIMEOUT = { requestTimeout: 20 };

const LONG = { requestTimeout: 5000 };

const answer = () =>
  new Response("<ListTopicsResponse><ListTopicsResult/></ListTopicsResponse>");

const waitForAbortEvent = (signal) => once(signal, "abort");

// It only ends with its signal.
// eslint-disable-next-line riocuru/no-multiple-params -- The API of fetch.
const waitForAbort = (url, options) =>
  pipe(
    options,
    tap(pipe(get("signal"), waitForAbortEvent)),
    get("signal.reason"),
    reject,
  );

const listTopics = ({ fetch, maxAttempts = 1, options }) =>
  new sns.SNS({ ...config, fetch, maxAttempts }).listTopics({}, options);

const createHandler = () => ({
  handle: mock.fn(() => reject(new Error("not sent"))),
});

const send = tryCatch(
  ({ library, requestHandler }) =>
    new library.SNSClient({
      ...config,
      maxAttempts: 1,
      requestHandler,
    }).send(new library.ListTopicsCommand({}), OPTIONS),
  noop,
);

// The options that a requestHandler gets
const handlerOptions = pipe(
  (library) => ({ library, requestHandler: createHandler() }),
  tap(send),
  get("requestHandler.handle.mock.calls.0.arguments.1"),
);

const OPTIONS = {
  abortSignal: new AbortController().signal,
  requestTimeout: 5,
  custom: "value",
};

describe("requestTimeout", () => {
  test("is given to the requestHandler, as all the options", () =>
    pipe([sns, sdk], map(handlerOptions), expect([OPTIONS, OPTIONS])));

  test("stops fetch, and each attempt has its own time", (context) =>
    pipe(
      { send: waitForAbort },
      ({ send }) => context.mock.fn(send),
      tap((fetch) =>
        assert.rejects(
          listTopics({ fetch, maxAttempts: 2, options: TIMEOUT }),
          {
            name: "TimeoutError",
            message: "Request did not complete within 20 ms",
          },
        ),
      ),
      (fetch) => fetch.mock.callCount(),
      expect(2),
    ));

  test("does not hide a request which is cancelled", () =>
    assert.rejects(
      listTopics({
        fetch: waitForAbort,
        options: { ...LONG, abortSignal: AbortSignal.timeout(20) },
      }),
      { name: "AbortError" },
    ));

  test("does not stop a request which is answered in time", () =>
    pipe(
      { fetch: answer, options: LONG },
      listTopics,
      get("$metadata.httpStatusCode"),
      expect(200),
    ));
});
