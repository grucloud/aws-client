import "../../test/fakeAwsEnv.js";
import assert from "node:assert/strict";
import { Readable } from "node:stream";
import { describe, test } from "node:test";
import {
  all,
  assign,
  callProp,
  filter,
  first,
  forEach,
  get,
  keys,
  map,
  pipe,
  pluck,
  size,
  switchCase,
  tap,
  tryCatch,
} from "riocuru";
import * as sdk from "@aws-sdk/client-s3";
import {
  GetObject,
  ListDirectoryBuckets,
  s3,
  s3Presigner,
} from "@grucloud/aws-client-s3";
import * as v3 from "@grucloud/aws-client-s3/v3";
import { config, expect } from "../../test/mock.js";

// The requests for the directory buckets, compared with the ones of the AWS SDK

const Bucket = "my-bucket--use1-az4--x-s3";

const object = { Bucket, Key: "a b" };

const Body = "text";

const OBJECTS = [
  ["GetObject", object],
  ["PutObject", { ...object, Body }],
  ["ListObjectsV2", { Bucket }],
  ["HeadBucket", { Bucket }],
  ["UploadPart", { ...object, Body, PartNumber: 1, UploadId: "id" }],
  ["CopyObject", { ...object, CopySource: "a/b" }],
  ["CreateSession", { Bucket, SessionMode: "ReadOnly" }],
  ["GetObject", { ...object, Bucket: "other--usw2-lax1-az1--x-s3" }],
  ["ListDirectoryBuckets", { MaxDirectoryBuckets: 2 }],
];

const BUCKETS = [
  ["CreateBucket", { Bucket }],
  ["DeleteBucket", { Bucket }],
  ["PutBucketPolicy", { Bucket, Policy: "{}" }],
  ["GetBucketEncryption", { Bucket }],
];

const OTHERS = [
  ["GetObject", { Bucket: "my-bucket", Key: "key" }],
  ["ListBuckets", {}],
];

const later = (time) => new Date(Date.now() + time).toISOString();

const sessionOf = ({ id = 1, time }) =>
  `<CreateSessionResult><Credentials><AccessKeyId>SESSION</AccessKeyId><SecretAccessKey>secret</SecretAccessKey><SessionToken>token-${id}</SessionToken><Expiration>${later(time)}</Expiration></Credentials></CreateSessionResult>`;

const isSession = pipe(get("query"), (query) => "session" in query);

const signedHeader = /^x-amz-(s3session|security|checksum|create)/;

const scopeOf = pipe(
  get("headers.authorization"),
  callProp("match", /Credential=(\w+)\/\d+\/([^,]+)/),
  ([, key, scope]) => `${key}/${scope}`,
);

const summary = all({
  method: get("method"),
  host: get("hostname"),
  port: get("port"),
  path: get("path"),
  query: get("query"),
  scope: scopeOf,
  headers: pipe(
    get("headers"),
    Object.entries,
    filter(pipe(first, callProp("match", signedHeader))),
    Object.fromEntries,
  ),
});

const replyOf = switchCase(
  isSession,
  pipe(all({ id: get("requests.length"), time: get("time") }), sessionOf),
  get(["headers", "x-amz-copy-source"]),
  "<CopyObjectResult/>",
  "",
);

const toResponse = (text) => ({
  response: {
    statusCode: 200,
    headers: {},
    body: Readable.from([Buffer.from(text)]),
  },
});

const append = (list) => (item) => list.push(item);

const handlerOf = ({ requests, time = 300e3 }) => ({
  handle: pipe(
    tap(pipe(summary, append(requests))),
    assign({ requests: () => requests, time }),
    replyOf,
    toResponse,
  ),
});

const credentials = { ...config.credentials, sessionToken: "token" };

const errorOf = ({ name }) => ({ error: name });

const createClient = ({ library, requests, time, ...options }) =>
  new library.S3Client({
    ...config,
    credentials,
    maxAttempts: 1,
    requestHandler: handlerOf({ requests, time }),
    ...options,
  });

const send = ({ library, client }) =>
  tryCatch(
    ([action, input]) => client.send(new library[action + "Command"](input)),
    errorOf,
  );

// The requests of some operations, one after the other
const run = ({ commands, ...options }) =>
  pipe(
    { ...options, requests: [] },
    assign({ client: createClient }),
    (context) =>
      pipe(commands, map.series(send(context)), pluck("error"), (errors) => ({
        requests: context.requests,
        errors,
      })),
  );

const compare = (options) =>
  pipe(
    [v3, sdk],
    map((library) => run({ ...options, library })),
    ([ours, theirs]) => assert.deepEqual(ours, theirs),
  );

const withEndpoint = { endpoint: "http://localhost:9000/path" };

const CONFIGURATIONS = {
  "in us-east-1": { region: "us-east-1" },
  "in China": { region: "cn-north-1" },
  "without session": { disableS3ExpressSessionAuth: true },
  "with forcePathStyle": { forcePathStyle: true },
  "with an endpoint, without session": {
    ...withEndpoint,
    disableS3ExpressSessionAuth: true,
  },
};

describe("The requests for a directory bucket are the ones of the AWS SDK", () =>
  pipe(
    CONFIGURATIONS,
    Object.entries,
    forEach(([name, options]) => {
      test("the objects " + name, () =>
        compare({ ...options, commands: OBJECTS }),
      );

      test("the buckets " + name, () =>
        compare({ ...options, commands: BUCKETS }),
      );
    }),
  ));

test("The objects at another endpoint have a session", () =>
  compare({ ...withEndpoint, commands: OBJECTS }));

// The AWS SDK asks for a session, which needs the bucket.
test("A bucket is created at another endpoint without a session", () =>
  pipe(
    { ...withEndpoint, library: v3, commands: BUCKETS },
    countSessions,
    expect(0),
  ));

test("The other buckets keep their endpoint", () =>
  compare({ commands: OTHERS }));

test("A wrong name has the error of the AWS SDK", () =>
  compare({
    commands: [
      ["GetObject", { Bucket: "a--x-s3", Key: "key" }],
      ["GetObject", { Bucket: "a.b--use1-az4--x-s3", Key: "key" }],
    ],
  }));

const DISABLE = "AWS_S3_DISABLE_EXPRESS_SESSION_AUTH";

const compareWithEnvironment = tryCatch(
  pipe(
    tap(() => (process.env[DISABLE] = "true")),
    compare,
  ),
  undefined,
  () => delete process.env[DISABLE],
);

test("The environment disables the sessions", () =>
  compareWithEnvironment({ commands: OBJECTS }));

const twice = [OBJECTS[0], OBJECTS[0]];

const countSessions = pipe(
  run,
  get("requests"),
  pluck("query"),
  filter((query) => "session" in query),
  size,
);

test("A session is used again", () =>
  pipe({ library: v3, commands: twice }, countSessions, expect(1)));

test("Requests at the same time share a session", () =>
  pipe(
    { library: v3, requests: [] },
    assign({ client: createClient }),
    ({ requests, ...context }) =>
      pipe(
        twice,
        map(send(context)),
        () => requests,
        map(pipe(get("query"), keys, first)),
      ),
    expect(["session", "x-id", "x-id"]),
  ));

test("A session which expires within a minute is replaced", () =>
  pipe({ library: v3, commands: twice, time: 50e3 }, countSessions, expect(2)));

// A new key for each request, as the client does not keep the ones of such a provider
const rotatingCredentials = Object.defineProperty(
  () => ({
    accessKeyId: "KEY" + crypto.getRandomValues(new Uint32Array(1))[0],
    secretAccessKey: "secret",
  }),
  "memoized",
  { value: true },
);

test("Other credentials need another session", () =>
  pipe(
    { library: v3, commands: twice, credentials: rotatingCredentials },
    countSessions,
    expect(2),
  ));

const failWith = (response) => () => response;

test("An error of CreateSession is the one of the request", () =>
  assert.rejects(
    new v3.S3Client({
      ...config,
      fetch: failWith(
        new Response(
          "<Error><Code>NoSuchBucket</Code><Message>no</Message></Error>",
          { status: 404 },
        ),
      ),
    }).send(new v3.GetObjectCommand(object)),
    v3.NoSuchBucket,
  ));

test("A session without credentials is refused", () =>
  assert.rejects(
    s3({
      ...config,
      fetch: failWith(new Response("<CreateSessionResult/>")),
    })(GetObject, object),
    { message: "CreateSession gave no credentials" },
  ));

const answerSession = () =>
  pipe({ time: 300e3 }, sessionOf, (text) => new Response(text));

test("The URL of an object is signed with a session", () =>
  pipe(
    s3Presigner({ ...config, fetch: answerSession }),
    (presign) => presign(GetObject, object),
    (url) => new URL(url),
    all({
      host: get("host"),
      token: ({ searchParams }) => searchParams.get("X-Amz-S3session-Token"),
      hasOther: ({ searchParams }) => searchParams.has("X-Amz-Security-Token"),
      isSigned: pipe(
        ({ searchParams }) => searchParams.get("X-Amz-Credential"),
        callProp("startsWith", "SESSION/"),
      ),
    }),
    expect({
      host: "my-bucket--use1-az4--x-s3.s3express-use1-az4.eu-west-1.amazonaws.com",
      token: "token-1",
      hasOther: false,
      isSigned: true,
    }),
  ));

const LIST =
  "<ListAllMyDirectoryBucketsResult><Buckets><Bucket><Name>name</Name></Bucket></Buckets></ListAllMyDirectoryBucketsResult>";

test("The client which is not v3 lists the directory buckets", () =>
  pipe(
    s3({ ...config, fetch: failWith(new Response(LIST)) }),
    (client) => client(ListDirectoryBuckets, {}),
    get("Buckets"),
    expect([{ Name: "name" }]),
  ));
