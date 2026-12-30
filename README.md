# aws-client

AWS clients built with riocuru, native fetch, Web Crypto and saxes.
Each service is an independent npm workspace package.
Installing one client includes its schema and the shared `@grucloud/aws-client-core` runtime.

[Supported services](SERVICES.md) lists each package, its factory, operation count and protocol.

The name of a package ends as the one of the AWS SDK: `@aws-sdk/client-route-53` is `@grucloud/aws-client-route-53`.

Each client has two entry points:

| Import                        | Call                                   | Use it to                                                                               |
| ----------------------------- | -------------------------------------- | --------------------------------------------------------------------------------------- |
| `@grucloud/aws-client-sns`    | `client(ListTopics)`                   | [Import only the operations you use](#function-api). Bundlers can discard the others.   |
| `@grucloud/aws-client-sns/v3` | `client.send(new ListTopicsCommand())` | [Replace the AWS SDK v3](#replace-the-aws-sdk) in existing code, with the same classes. |

## Function API

```sh
npm install @grucloud/aws-client-sns
```

Requires Node.js 26 or later.

```js
import { sns, ListTopics, GetTopicAttributes } from "@grucloud/aws-client-sns";

const config = {
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
};
const client = sns(config);
const { Topics } = await client(ListTopics);
const { Attributes } = await client(
  GetTopicAttributes,
  { TopicArn: Topics[0].TopicArn },
  { abortSignal: AbortSignal.timeout(5000) },
);
```

The arguments are the operation, its input and the options. The last two are optional.
Bundlers can discard the operations you do not import. `s3Presigner` is called the same way.

### Input values

A field of type timestamp takes a `Date`. A binary field takes bytes or text,
not base64: the client encodes it. Invalid input is refused before any request.

### Errors

The errors have the names of the AWS SDK. `error.Code` is the code that AWS answers, which may differ:
`NoSuchEntity` for a `NoSuchEntityException` of IAM.

### Region and credentials

Use a credentials object or an async provider. When the provider returns an
`expiration`, a `Date` or an ISO string, the client keeps the credentials until 5
minutes before. Otherwise, it calls the provider for each request.

To use the profiles of `~/.aws`, see [@grucloud/credential-providers](credential-providers/README.md)
and [@grucloud/node-config-provider](node-config-provider/README.md):

```js
import { fromIni } from "@grucloud/credential-providers";
import { loadConfig } from "@grucloud/node-config-provider";

const options = { profile: "dev" };

const region = await loadConfig(
  { configFileSelector: ({ region }) => region },
  options,
)();

const credentials = fromIni(options);

const client = sns({ region, credentials });
```

### Local testing

Supply a trusted `endpoint` origin or a custom `fetch` implementation. Each request sends
credentials-related headers to that endpoint. Use HTTPS outside local tests.

## HTTP handlers for the AWS SDK

For the clients of the AWS SDK, [@grucloud/node-http-handler](node-http-handler/README.md)
has a `NodeHttp2Handler`, and a `NodeHttpHandler` with a connection timeout and a limit of connections. It also gives the error of
[a stream which fails](node-http-handler/README.md#a-stream-which-fails), which stops the process with the
handler of the AWS SDK.

## Replace the AWS SDK

Each client has a `v3` entry point with the classes of the AWS SDK v3. Install it with
`@grucloud/credential-providers`, which finds the region and the credentials:

```sh
npm install @grucloud/aws-client-sns @grucloud/credential-providers
```

Then only the name of the package changes:

```js
import {
  SNS,
  SNSClient,
  ListTopicsCommand,
  NotFoundException,
} from "@grucloud/aws-client-sns/v3";

await new SNS({}).listTopics({});
await new SNSClient({}).send(new ListTopicsCommand({}));
```

As with the AWS SDK:

- `region`, `credentials`, `endpoint` and `maxAttempts` come from the configuration, a value
  or a function, then from the environment, then from the files of AWS.
- The functions of the configuration are called for each request: `region`, `endpoint`, `useFipsEndpoint` and the other ones
  may change. `retryMode` and the number of attempts are the ones of the first request, and the credentials are kept, as
  explained below. The environment and the files are read once.
- An answer which is not JSON or XML, from a proxy for example, has the error of the parser, a `SyntaxError` for JSON, and not
  a `SNSServiceException`. It has `$metadata`, and the text of the answer is in `$response.body`.
- `endpoint` may have a path, for a proxy. `ignoreConfiguredEndpointUrls`,
  `AWS_IGNORE_CONFIGURED_ENDPOINT_URLS` or `ignore_configured_endpoint_urls` in a profile ignore the
  endpoint of the environment and of the files.
- `useFipsEndpoint` and `useDualstackEndpoint` choose the endpoints of FIPS and of IPv6. They also come from
  `AWS_USE_FIPS_ENDPOINT` and `AWS_USE_DUALSTACK_ENDPOINT`, or from `use_fips_endpoint` and `use_dualstack_endpoint` in
  a profile. The region `fips-us-east-1` is `us-east-1` with `useFipsEndpoint`. With an `endpoint`, they give an
  `EndpointError`. The clients do not know which services have such an endpoint in a region: the host may not exist.
- `region` comes from `AWS_REGION`, then from `~/.aws/credentials`, then from `~/.aws/config`.
- The credentials are kept until 5 minutes before their expiration.
  `client.config.credentials({ forceRefresh: true })` loads them again, for the next requests too.
- When AWS refuses them before, with `ExpiredToken` or `ExpiredTokenException`, `invalidate` of the provider forgets them
  and the request is sent again. The providers of `@grucloud/credential-providers` have it, unless their credentials have no
  expiration. As in the AWS SDK, a function of yours is not called again: use `forceRefresh`.
- `send(command, { requestTimeout: 1000 })` gives its options to the `requestHandler`. With `fetch`, each
  attempt has this time to get an answer. A `NodeHttpHandler` only warns, unless it has `throwOnRequestTimeout: true`.
- The errors are instances of `NotFoundException`, `SNSServiceException`… with `$fault`,
  `$metadata` and `Code`.
- A request is sent again after a temporary error, 3 attempts by default, 4 for DynamoDB, with the same
  idempotency token. The errors that AWS marks as temporary, such as `ReplicatedWriteConflictException`,
  have `$retryable`. It waits as long as `Retry-After` asks, up to 5 seconds more than usual.
  Each client has a quota of retries, which stops them when a service is down.
- `retryMode: "adaptive"`, `AWS_RETRY_MODE` or `retry_mode` in a profile also slows down the requests of a client
  once its service throttles. `retryStrategy` accepts a strategy of the AWS SDK, such as `ConfiguredRetryStrategy` of
  `@smithy/core/retry`, or an object with `acquireInitialRetryToken`, `refreshRetryTokenForRetry` and `recordSuccess`.
- Each attempt has the headers `amz-sdk-invocation-id`, the same for all the attempts of a request, and
  `amz-sdk-request: attempt=1; max=3`.
- The clock is corrected with the date of the answers, unless `disableClockSkewCorrection` is `true`.
- `requestHandler` accepts a `NodeHttpHandler`. The default one is `fetch`, and a `NodeHttpHandler` for S3,
  whose `requestHandler` may also be the options: `{ httpsAgent: { maxSockets: 200 } }`.
- Athena’s `GetQueryResultStream` returns a Node.js readable `Body` with the SDK stream helpers.
- In S3, `Body` is a stream with `transformToString`, and `Expires` is a `Date`. The stream is not read
  in advance: read it to the end or destroy it, to release its connection. Its checksum is verified
  at the end, unless `responseChecksumValidation` is `WHEN_REQUIRED`.
- S3 gets a CRC32 of the body, or the `ChecksumAlgorithm` of the input: `CRC32C`, `CRC64NVME`, `SHA1`,
  `SHA256` or `MD5`. `SHA512`, `XXHASH64`, `XXHASH3` and `XXHASH128` also work, without the option
  `checksumAlgorithms` that the AWS SDK needs for them. This option replaces the ones of the client.
  With `requestChecksumCalculation: "WHEN_REQUIRED"`, only when S3 needs one or
  when the input asks for it.

- `Body` may be a stream. S3 gets it as it is read, once, when its length is known: from
  `ContentLength`, or for a file of `createReadStream`. Without a length, the stream is read in memory
  before, where the AWS SDK fails.
- `paginateListTopics({ client }, input)` gives the pages of an operation, and
  `waitUntilBucketExists({ client, maxWaitTime: 60 }, input)` waits for a resource. `waitForBucketExists`
  gives the state instead of an error. As in the AWS SDK, the waiters do not follow JMESPath for
  a missing field: `waitUntilKeyPairExists` accepts a key pair without a name, and an answer that an expression
  cannot read does not match, so the waiter tries again.

```js
import { paginateListTopics, SNSClient } from "@grucloud/aws-client-sns/v3";

for await (const { Topics } of paginateListTopics(
  { client: new SNSClient() },
  {},
)) {
  console.log(Topics);
}
```

The types of TypeScript are in another package, for the `v3` entry points, and `document` and `util` of DynamoDB. See
[@grucloud/aws-client-types](types/README.md):

```sh
npm install --save-dev @grucloud/aws-client-types
```

`@aws-sdk/lib-dynamodb` and `@aws-sdk/util-dynamodb` are replaced by
`@grucloud/aws-client-dynamodb/document` and `@grucloud/aws-client-dynamodb/util`, see
[the document client](clients/dynamodb/README.md#document-client).

A bundler keeps the commands which are imported. `SNS`, with a method for each operation,
keeps all of them.

### Experimental v3 middleware

All `/v3` clients and commands expose `middlewareStack`. Use `initialize` to
change input before serialization and `build` to add headers before signing.

```js
import { EC2Client, DescribeRegionsCommand } from "@grucloud/aws-client-ec2/v3";

const client = new EC2Client({ region: "us-east-1" });
const command = new DescribeRegionsCommand({});

client.middlewareStack.add(
  (next, context) => (args) => {
    console.log(context.commandName);
    return next(args);
  },
  { step: "initialize", name: "logCommand" },
);

command.middlewareStack.add(
  (next) => (args) => {
    args.request.headers["x-example"] = "hello";
    return next(args);
  },
  { step: "build", name: "exampleHeader" },
);

const result = await client.send(command);
client.middlewareStack.remove("logCommand");
```

- Register with `add` or a plugin's `applyToStack` via `use`. Remove by name or
  function. A duplicate name within one stack requires `override: true`.
- Within a step, entries run in high, normal, then low priority order. Ties
  preserve registration order, with client entries before command entries.
- `initialize` wraps the send. Each attempt runs `serialize` and `build` on the
  serialized request, then `finalizeRequest` and `deserialize` after signing.
  Retry attempts repeat the build phase. Keep request changes idempotent.
- `deserialize` receives the HTTP response from `next` before decoding.
  Reading the body consumes it. Other steps can inspect the decoded `output`
  on successful requests.

This prototype exposes `clientName` and `commandName` in the context. It supports
method, header and body edits before signing. The destination URL is fixed.
It omits relative placement, tags, aliases, SDK built-in middleware names and
stack introspection. The native function API has no middleware stack.

For S3, change the input in `initialize` so the checksum matches the body.
DynamoDB document clients share their underlying client's stack. Document commands
run middleware on the translated DynamoDB request and response.

### Differences with the AWS SDK

See [SDK compatibility gaps](GAPS.md) for ignored options, missing APIs, behavior differences and service-specific notes.

## Workspaces

Run `npm ci` at the repository root to link the workspaces. To test or pack one client:

```sh
npm test --workspace @grucloud/aws-client-ec2
npm pack --workspace @grucloud/aws-client-ec2 --dry-run
```

## Release

See [Releasing AWS clients](RELEASING.md) for versioning, publishing to npm,
and configuring GitHub Actions as a trusted publisher.

## Development

See the [development guide](DEVELOPMENT.md) for benchmarks, testing with the
AWS Emulator, rebuilding service schemas, and the schema format.
