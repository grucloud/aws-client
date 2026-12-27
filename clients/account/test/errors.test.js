import "../../../test/fakeAwsEnv.js";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { describe, test } from "node:test";
import {
  append,
  forEach,
  get,
  identity,
  map,
  pick,
  pipe,
  tryCatch,
} from "riocuru";
import * as sdk from "@aws-sdk/client-account";
import * as own from "@grucloud/aws-client-account/v3";
import { config } from "../../../test/mock.js";

const EXCEPTIONS = [
  "AccessDeniedException",
  "ConflictException",
  "InternalServerException",
  "ResourceNotFoundException",
  "ResourceUnavailableException",
  "TooManyRequestsException",
  "ValidationException",
];

const typeOf = append(":http://internal.amazon.com/");

const toResponse = (name) => ({
  response: {
    statusCode: 400,
    headers: { "x-amzn-errortype": typeOf(name) },
    body: Readable.from([JSON.stringify({ message: "m", reason: "r" })]),
  },
});

const fields = pick(["name", "message", "errorType", "reason", "$fault"]);

const receive = (name) =>
  map(
    pipe(
      (library) => ({
        library,
        client: new library.AccountClient({
          ...config,
          maxAttempts: 1,
          requestHandler: { handle: () => toResponse(name) },
        }),
      }),
      tryCatch(
        ({ library, client }) =>
          client.send(new library.GetAccountInformationCommand({})),
        identity,
      ),
      fields,
    ),
  );

const compare = (name) =>
  pipe([own, sdk], receive(name), ([actual, expected]) =>
    assert.deepEqual(actual, expected),
  );

// errorType comes from a header.
describe("the errors of Account have the fields of the AWS SDK", () =>
  pipe(
    EXCEPTIONS,
    forEach((name) => test(name, () => compare(name))),
  ));

test("the error has its type", () =>
  pipe([own], receive("ConflictException"), get("0.errorType"), (actual) =>
    assert.equal(actual, typeOf("ConflictException")),
  ));
