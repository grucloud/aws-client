import {
  all,
  and,
  assign,
  callProp,
  eq,
  get,
  not,
  or,
  pipe,
  prepend,
  reject,
  switchCase,
  tap,
  unless,
  when,
} from "riocuru";
import { cacheCredentials } from "./credentials.js";
import { endpointError } from "./endpoint.js";
import { partition } from "./partitions.js";

// The directory buckets of S3 Express One Zone, name--zone--x-s3. Their objects have an
// endpoint for each zone, and requests signed with the credentials of a session, which
// CreateSession gives for 5 minutes. The buckets themselves have an endpoint for each
// region, and the usual credentials.

const NAME =
  /^(?=.{3,63}$)[a-z0-9]([a-z0-9-]*[a-z0-9])?--(?<zone>[a-z0-9]+(-[a-z0-9]+)+)--xa?-s3$/;

export const isDirectoryName = (bucket) => /--xa?-s3$/.test(bucket);

const isDirectory = pipe(get("input.Bucket"), isDirectoryName);

const isControl = eq(get("operation.directory"), "control");

// ListDirectoryBuckets
const isList = and(
  isControl,
  not(pipe(get("operation.http.1"), callProp("startsWith", "/{Bucket}"))),
);

// The error of the AWS SDK
const invalidName = () =>
  endpointError("Unrecognized S3Express bucket name format.");

const zoneOf = pipe(
  get("input.Bucket"),
  callProp("match", NAME),
  get("groups.zone"),
  unless(Boolean, invalidName),
);

// s3express-control-fips, but s3express-fips-usw2-az1
const endpointOf = pipe(
  all({
    name: get("name"),
    region: get("region"),
    dualstack: switchCase(get("useDualstackEndpoint"), ".dualstack", ""),
    suffix: pipe(get("region"), partition, get("suffix")),
  }),
  ({ name, region, dualstack, suffix }) =>
    new URL(`https://s3express-${name}${dualstack}.${region}.${suffix}`),
);

// As in the AWS SDK, all the buckets of another endpoint are in its host name.
const locate = switchCase(
  get("isEndpoint"),
  all({ url: get("url"), isCustom: false }),
  isControl,
  all({
    url: pipe(
      assign({
        name: switchCase(get("useFipsEndpoint"), "control-fips", "control"),
      }),
      endpointOf,
    ),
    isCustom: true,
  }),
  all({
    url: pipe(
      assign({
        name: switchCase(
          get("useFipsEndpoint"),
          pipe(get("zone"), prepend("fips-")),
          get("zone"),
        ),
      }),
      endpointOf,
    ),
    isCustom: false,
  }),
);

const toCredentials = all({
  accessKeyId: get("AccessKeyId"),
  secretAccessKey: get("SecretAccessKey"),
  sessionToken: get("SessionToken"),
  expiration: get("Expiration"),
  tokenName: "X-Amz-S3session-Token",
});

const noCredentials = () =>
  reject(new Error("CreateSession gave no credentials"));

// Without the signal of the request: others may wait for the same session.
const toSessionRequest = ({ operation, context }) => ({
  ...context,
  operation: operation.schema,
  input: { Bucket: context.input.Bucket },
  signal: undefined,
  handlerOptions: undefined,
  retryHeaders: undefined,
  checksum: undefined,
});

const createSession = ({ send, ...options }) =>
  pipe(
    options,
    toSessionRequest,
    send,
    get("Credentials"),
    unless(and(get("AccessKeyId"), get("SecretAccessKey")), noCredentials),
    toCredentials,
  );

// The last minute of a session is not used, as in the AWS SDK.
const MARGIN = 60e3;

const isOther = not(
  eq(get("state.accessKeyId"), get("context.credentials.accessKeyId")),
);

// The sessions belong to the credentials which created them.
const forgetOthers = when(
  isOther,
  tap(({ state, context }) => {
    state.accessKeyId = context.credentials.accessKeyId;
    state.sessions = new Map();
  }),
);

const createCache = ({ clock }) =>
  cacheCredentials({ clock, margin: MARGIN })(createSession);

// One cache for each bucket
const cacheOf = ({ state: { sessions }, clock, context: { input } }) =>
  sessions.getOrInsertComputed(input.Bucket, () => createCache({ clock }));

const sessionOf = pipe(
  forgetOthers,
  assign({ load: cacheOf }),
  ({ load, ...options }) => load(options),
);

// With another endpoint, the AWS SDK also wants a session for the buckets themselves: it
// cannot create one there, as its session needs the bucket.
const hasNoSession = or(
  get("isSessionDisabled"),
  isControl,
  eq(get("operation.directory"), "credentials"),
);

const atEndpoint = (context) => ({
  ...context,
  ...locate(context),
  service: "s3express",
});

const withSession = ({ context, ...options }) =>
  pipe({ context, ...options }, sessionOf, (credentials) => ({
    ...context,
    credentials,
  }));

// operation: CreateSession. Gives, for each client, the function which changes the
// endpoint and the credentials of a request to a directory bucket.
export const directoryBuckets =
  (operation) =>
  ({ clock, state = {} }) =>
  (send) =>
    when(
      or(isList, isDirectory),
      pipe(
        assign({ zone: unless(isList, zoneOf) }),
        atEndpoint,
        unless(
          hasNoSession,
          pipe(
            (context) => ({ context, state, clock, operation, send }),
            withSession,
          ),
        ),
      ),
    );
