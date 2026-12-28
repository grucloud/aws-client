import { Readable } from "node:stream";
import {
  all,
  and,
  applyTo,
  assign,
  callProp,
  eq,
  identity,
  get,
  isString,
  not,
  or,
  pipe,
  switchCase,
  tap,
  unless,
  when,
} from "riocuru";
import { askChecksum, verifier } from "./v3Checksum.js";
import { readBody } from "./v3Body.js";
import { isIterable, toChunks } from "./v3Transport.js";
import { lengthOf } from "./v3Upload.js";

// What the AWS SDK does for S3 only: the bodies are streams, Expires is a Date, and
// a bucket is created in the region of the client. The other bodies, of Lambda for
// example, are bytes with transformToString.

// The binary field which is the whole body of a request or of an answer
const bodyField = switchCase(
  eq(get("payload.1"), 4),
  get("payload.0"),
  undefined,
);

const isBlob = (value) => value instanceof Blob;

const readStream = pipe(
  Array.fromAsync,
  (chunks) => new Blob(chunks),
  callProp("bytes"),
);

const toReadBytes = ({ body, signal }) =>
  readBody({ body, signal, read: readStream });

const setBody = (toBytes) => (context) => ({
  ...context.input,
  [context.operation.field]: toBytes(context),
});

const withLength = ({ input, ContentLength }) => ({ ...input, ContentLength });

// S3 needs the length of a stream. It has no MD5 after the bytes.
const uploadLength = switchCase(
  and(
    eq(get("operation.service"), "s3"),
    not(eq(get("input.ChecksumAlgorithm"), "MD5")),
  ),
  pipe(
    all({ body: get("body"), ContentLength: get("input.ContentLength") }),
    lengthOf,
  ),
  undefined,
);

// A stream with a length is sent as it is read. The other ones are read before.
const prepareStream = pipe(
  assign({ ContentLength: uploadLength }),
  switchCase(
    eq(get("ContentLength"), undefined),
    pipe(assign({ bytes: toReadBytes }), setBody(get("bytes"))),
    withLength,
  ),
);

const prepareBody = pipe(
  assign({ body: ({ input, operation }) => input[operation.field] }),
  switchCase(
    pipe(get("body"), isBlob),
    pipe(
      assign({ bytes: pipe(get("body"), callProp("bytes")) }),
      setBody(get("bytes")),
    ),
    pipe(get("body"), isIterable),
    prepareStream,
    get("input"),
  ),
);

const isS3 = eq(get("service"), "s3");

const addLocation = (region) =>
  assign({
    CreateBucketConfiguration: ({ CreateBucketConfiguration }) => ({
      LocationConstraint: region,
      ...CreateBucketConfiguration,
    }),
  });

const hasLocation = or(
  get("input.CreateBucketConfiguration.LocationConstraint"),
  get("input.CreateBucketConfiguration.Location"),
);

const isElsewhere = and(
  eq(get("operation.action"), "CreateBucket"),
  not(eq(get("region"), "us-east-1")),
  not(hasLocation),
);

export const prepareInput = pipe(
  askChecksum,
  when(
    isElsewhere,
    assign({ input: ({ input, region }) => addLocation(region)(input) }),
  ),
  assign({
    operation: ({ operation }) => ({
      ...operation,
      field: bodyField(operation.schema.input),
    }),
  }),
  switchCase(get("operation.field"), prepareBody, get("input")),
);

const toText = (bytes) => (encoding) => Buffer.from(bytes).toString(encoding);

// As in the AWS SDK, transformToWebStream throws: it does not return a promise.
// eslint-disable-next-line riocuru/no-block-arrow -- See above.
const refuse = (message) => () => {
  // eslint-disable-next-line riocuru/no-imperative-control-flow -- See above.
  throw new Error(message);
};

const checkUnread = when(
  get("transformed"),
  refuse("The stream has already been transformed."),
);

const checkUnused = unless(
  eq(get("stream.readableFlowing"), null),
  refuse("The stream has been consumed by other callbacks."),
);

const markTransformed = tap((state) => {
  state.transformed = true;
});

const takeStream = pipe(checkUnread, markTransformed, get("stream"));

const takeBytes = pipe(takeStream, readStream);

const takeWebStream = pipe(
  checkUnread,
  checkUnused,
  takeStream,
  Readable.toWeb,
);

// As the streams of the AWS SDK, which are read once
const readers = pipe(
  (stream) => ({ stream, transformed: false }),
  (state) => ({
    transformToByteArray: { value: () => Promise.try(takeBytes, state) },
    transformToString: {
      value: (encoding) =>
        pipe(
          () => Promise.try(takeBytes, state),
          (bytes) => toText(bytes)(encoding),
        )(),
    },
    transformToWebStream: { value: () => takeWebStream(state) },
  }),
);

// The body is not read before the caller does it: a large object is not in memory.
const toStream = (verify) =>
  pipe(
    toChunks,
    verify,
    (chunks) => Readable.from(chunks, { objectMode: false }),
    (stream) => Object.defineProperties(stream, readers(stream)),
  );

const toBlobAdapter = (bytes) =>
  Object.defineProperties(bytes, {
    transformToString: { value: toText(bytes) },
  });

// "0" is not a date for the AWS SDK, but the year 2000 for JavaScript.
const isHttpDate = callProp("match", /^[A-Z][a-z]+, .* GMT$/);

const toValidDate = pipe(
  (text) => new Date(text),
  when(pipe(callProp("getTime"), Number.isNaN), undefined),
);

const toDate = switchCase(isHttpDate, toValidDate, undefined);

const toBody = ({ operation, ...options }) =>
  switchCase(
    () => isS3(operation),
    ({ body, output }) =>
      pipe({ ...options, output }, verifier, toStream, applyTo(body)),
    pipe(get("body"), toBlobAdapter),
  );

// The network errors have the names of Node.js, as when the request is sent.
const explainEvents = switchCase(
  Boolean,
  ([field]) => assign({ [field]: pipe(get([field]), toChunks) }),
  () => identity,
);

export const convertOutput = ({ operation, input, isRaw, algorithms }) =>
  pipe(
    pipe(operation, get("schema.output.events"), explainEvents),
    when(
      pipe(get("Expires"), isString),
      assign({
        Expires: pipe(get("Expires"), toDate),
        ExpiresString: get("Expires"),
      }),
    ),
    pipe(
      operation,
      get("schema.output"),
      bodyField,
      switchCase(
        Boolean,
        (field) =>
          assign({
            [field]: pipe(
              all({ body: get([field]), output: identity }),
              toBody({ operation, input, isRaw, algorithms }),
            ),
          }),
        () => identity,
      ),
    ),
  );
