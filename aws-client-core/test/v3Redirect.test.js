import "../../test/fakeAwsEnv.js";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { describe, mock, test } from "node:test";
import {
  all,
  applyTo,
  assign,
  forEach,
  get,
  identity,
  map,
  objOf,
  pipe,
  tryCatch,
} from "riocuru";
import * as sdk from "@aws-sdk/client-s3";
import * as own from "@grucloud/aws-client-s3/v3";
import { config, expect } from "../../test/mock.js";

const LONDON = { "x-amz-bucket-region": "eu-west-2" };

const errorBody = (code) =>
  `<Error><Code>${code}</Code><Message>m</Message></Error>`;

const OK = { statusCode: 200 };

const MOVED = {
  statusCode: 301,
  headers: LONDON,
  body: errorBody("PermanentRedirect"),
};

const toResponse = pipe(
  assign({
    headers: get("headers", {}),
    body: pipe(get("body", ""), (body) => [body], Readable.from),
  }),
  objOf("response"),
);

// Gives the answers in order
const createHandler = ({ answers }) => ({
  metadata: {},
  handle: mock.fn(() => toResponse(answers.shift())),
});

const createClient = ({ library, requestHandler, options }) =>
  new library.S3Client({
    ...config,
    followRegionRedirects: true,
    maxAttempts: 1,
    requestHandler,
    ...options,
  });

const send = tryCatch(
  ({ library, client, action, createInput }) =>
    client.send(new library[`${action}Command`](createInput())),
  identity,
);

// "s3.eu-west-2.amazonaws.com eu-west-2", the address and the region of the signature
const placeOf = ({ arguments: [{ hostname, headers }] }) =>
  `${hostname} ${headers.authorization.split("/")[2]}`;

const placesOf = ({ handle }) => handle.mock.calls.map(placeOf);

const OBJECT = { Bucket: "b", Key: "k" };

const createObject = () => ({ ...OBJECT });

// => { name, places }, with the name of the error if there is one
const run =
  ({ answers, action = "GetObject", createInput = createObject, options }) =>
  (library) =>
    pipe(
      { library, action, createInput, options, answers: [...answers] },
      assign({ requestHandler: createHandler }),
      assign({ client: createClient }),
      assign({ output: send }),
      all({
        name: get("output.name"),
        places: pipe(get("requestHandler"), placesOf),
      }),
    );

const LIBRARIES = [own, sdk];

const isSame = ({ expected, ...context }) =>
  pipe(LIBRARIES, map(run(context)), expect([expected, expected]));

const IRELAND = "s3.eu-west-1.amazonaws.com eu-west-1";

const FOLLOWED = {
  name: undefined,
  places: [IRELAND, "s3.eu-west-2.amazonaws.com eu-west-2"],
};

const refusedAs = (name) => ({ name, places: [IRELAND] });

const CASES = {
  "for a bucket which is elsewhere": {
    answers: [MOVED, OK],
    expected: FOLLOWED,
  },
  "for HeadBucket, whose answer has no code": {
    action: "HeadBucket",
    answers: [{ statusCode: 400, headers: LONDON }, OK],
    expected: FOLLOWED,
  },
  "for a wrong location": {
    answers: [
      {
        ...MOVED,
        statusCode: 400,
        body: errorBody("IllegalLocationConstraintException"),
      },
      OK,
    ],
    expected: FOLLOWED,
  },
  once: {
    answers: [MOVED, MOVED],
    expected: { ...FOLLOWED, name: "PermanentRedirect" },
  },
  "to the endpoint of the client, with another signature": {
    options: { endpoint: "https://localhost", forcePathStyle: true },
    answers: [MOVED, OK],
    expected: {
      name: undefined,
      places: ["localhost eu-west-1", "localhost eu-west-2"],
    },
  },
  "not without the name of the region": {
    answers: [{ ...MOVED, headers: {} }],
    expected: refusedAs("PermanentRedirect"),
  },
  "not for another error": {
    answers: [
      { ...MOVED, statusCode: 400, body: errorBody("InvalidArgument") },
    ],
    expected: refusedAs("InvalidArgument"),
  },
  "not by default": {
    options: { followRegionRedirects: undefined },
    answers: [MOVED],
    expected: refusedAs("PermanentRedirect"),
  },
};

describe("a redirection of S3 is followed", () => {
  pipe(
    CASES,
    Object.entries,
    forEach(([name, context]) => test(name, () => isSame(context))),
  );
});

const BYTES = [Buffer.from("abc")];

const createUpload = (options) => () => ({
  ...OBJECT,
  ...options,
  Body: Readable.from(BYTES),
});

const UPLOADS = [
  { options: { ContentLength: 3 }, expected: refusedAs("PermanentRedirect") },
  // Without a length, its bytes are in memory.
  { options: {}, expected: FOLLOWED },
];

const isFollowed = ({ options, expected }) =>
  pipe(
    { action: "PutObject", answers: [MOVED, OK] },
    assign({ createInput: () => createUpload(options) }),
    run,
    applyTo(own),
    expect(expected),
  );

// The AWS SDK fails with an error about the hash of the stream.
test("a stream which is already read is not sent to another region", () =>
  pipe(UPLOADS, forEach(isFollowed)));

test("the region must be a name", () =>
  pipe(
    {
      answers: [{ ...MOVED, headers: { "x-amz-bucket-region": "a.b/" } }, OK],
    },
    run,
    applyTo(own),
    expect(refusedAs("PermanentRedirect")),
  ));

test("the next request starts in the region of the client", () =>
  pipe(
    { library: own, answers: [MOVED, OK, OK] },
    assign({ requestHandler: createHandler }),
    assign({ client: createClient }),
    ({ client, requestHandler }) =>
      pipe(
        [createObject, createObject],
        map.series((createInput) =>
          send({ library: own, client, action: "GetObject", createInput }),
        ),
        () => placesOf(requestHandler),
        expect([...FOLLOWED.places, IRELAND]),
      ),
  ));
