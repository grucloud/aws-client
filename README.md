# aws-client

AWS clients for S3, SNS, SQS, EC2, IAM, STS, DynamoDB, ECS, Lambda, API Gateway, Route 53, CloudWatch Logs, CloudWatch Events, Step Functions, Secrets Manager, API Gateway V2, Elastic Load Balancing V2, SSM, Organizations, KMS, RDS, CloudFront, ACM, Athena, CloudTrail, CodeBuild, CodeCommit, CodeDeploy, CodePipeline, Comprehend, ECR, Firehose, Rekognition and Account Management built with riocuru, native fetch, Web Crypto and saxes.
Tested on Node.js 26. Each service is an independent npm workspace package.
Installing one client includes its schema and the shared `@grucloud/aws-client-core` runtime.
The workspace root is private.

| Import                                         | Factory                | Operations | Protocol  |
| ---------------------------------------------- | ---------------------- | ---------: | --------- |
| @grucloud/aws-client-s3                        | s3                     |        114 | REST-XML  |
| @grucloud/aws-client-sns                       | sns                    |         42 | AWS Query |
| @grucloud/aws-client-ec2                       | ec2                    |        869 | AWS Query |
| @grucloud/aws-client-iam                       | iam                    |        210 | AWS Query |
| @grucloud/aws-client-sts                       | sts                    |         15 | AWS Query |
| @grucloud/aws-client-account                   | account                |         21 | REST-JSON |
| @grucloud/aws-client-dynamodb                  | dynamodb               |         62 | AWS JSON  |
| @grucloud/aws-client-ecs                       | ecs                    |         88 | AWS JSON  |
| @grucloud/aws-client-lambda                    | lambda                 |         99 | REST-JSON |
| @grucloud/aws-client-sqs                       | sqs                    |         23 | AWS JSON  |
| @grucloud/aws-client-route-53                  | route53                |         83 | REST-XML  |
| @grucloud/aws-client-api-gateway               | apiGateway             |        124 | REST-JSON |
| @grucloud/aws-client-cloudwatch-logs           | cloudwatchLogs         |        118 | AWS JSON  |
| @grucloud/aws-client-cloudwatch-events         | cloudwatchEvents       |         51 | AWS JSON  |
| @grucloud/aws-client-sfn                       | sfn                    |         37 | AWS JSON  |
| @grucloud/aws-client-secrets-manager           | secretsManager         |         26 | AWS JSON  |
| @grucloud/aws-client-apigatewayv2              | apigatewayv2           |        103 | REST-JSON |
| @grucloud/aws-client-elastic-load-balancing-v2 | elasticLoadBalancingV2 |         51 | AWS Query |
| @grucloud/aws-client-ssm                       | ssm                    |        154 | AWS JSON  |
| @grucloud/aws-client-organizations             | organizations          |         64 | AWS JSON  |
| @grucloud/aws-client-kms                       | kms                    |         56 | AWS JSON  |
| @grucloud/aws-client-rds                       | rds                    |        193 | AWS Query |
| @grucloud/aws-client-cloudfront                | cloudfront             |        167 | REST-XML  |
| @grucloud/aws-client-acm                       | acm                    |         55 | AWS JSON  |
| @grucloud/aws-client-athena                    | athena                 |         76 | REST-JSON |
| @grucloud/aws-client-cloudtrail                | cloudtrail             |         60 | AWS JSON  |
| @grucloud/aws-client-codebuild                 | codebuild              |         59 | AWS JSON  |
| @grucloud/aws-client-codecommit                | codecommit             |         80 | AWS JSON  |
| @grucloud/aws-client-ecr                       | ecr                    |         62 | AWS JSON  |
| @grucloud/aws-client-codedeploy                | codedeploy             |         47 | AWS JSON  |
| @grucloud/aws-client-codepipeline              | codepipeline           |         44 | AWS JSON  |
| @grucloud/aws-client-comprehend                | comprehend             |         85 | AWS JSON  |
| @grucloud/aws-client-firehose                  | firehose               |         12 | AWS JSON  |
| @grucloud/aws-client-rekognition               | rekognition            |         75 | AWS JSON  |

Each folder in `clients/` contains the service factory and its operations, compiled from the Smithy model.
Shared signing, serialization, XML and JSON handling live in `src/`.
The counts describe model coverage: every operation is compared with the AWS SDK,
without network, and only representative ones are tested on the AWS Emulator. See the READMEs of
[S3](clients/s3/README.md), [DynamoDB](clients/dynamodb/README.md) and [RDS](clients/rds/README.md) for what their clients do not support.

The name of a package ends as the one of the AWS SDK: `@aws-sdk/client-route-53` is `@grucloud/aws-client-route-53`.

```js
import { sns, ListTopics } from "@grucloud/aws-client-sns";

const config = {
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
};
const client = sns(config);
const { Topics, NextToken } = await client(ListTopics);
```

### Named operations

Import each operation you use and pass it as the first argument.
The same convention applies to `s3Presigner`. Bundlers can discard unused
operation descriptors and the shared shapes they alone reference.

To call an operation by its name, add `/all` to the service import.
This entry point includes all operations and exports their names as a frozen array.

```js
import { sns, operations } from "@grucloud/aws-client-sns/all";

const client = sns(config);
await client("ListTopics");
```

The errors have the names of the AWS SDK. `error.Code` is the code that AWS answers, which may differ:
`NoSuchEntity` for a `NoSuchEntityException` of IAM.

A field of type timestamp takes a `Date`. A binary field takes bytes or text,
not base64: the client encodes it. Invalid input is refused before any request.

Use a credentials object or an async provider. When the provider returns an
`expiration`, a `Date` or an ISO string, the client keeps the credentials until 5
minutes before. Otherwise, it calls the provider for each request. Pass an optional
third argument `{ abortSignal }`. For local testing, supply a trusted endpoint
origin or a custom fetch implementation. Each request sends credentials-related
headers to that endpoint. Use HTTPS outside local tests.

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

### Differences with the AWS SDK

Compared with version 3.1197.0 of its clients. [S3](clients/s3/README.md#differences-with-the-aws-sdk),
[DynamoDB](clients/dynamodb/README.md#differences-with-the-aws-sdk),
[EC2](clients/ec2/README.md#values-the-aws-sdk-fills-in), [SQS](clients/sqs/README.md#differences-with-the-aws-sdk),
[Route 53](clients/route-53/README.md#differences-with-the-aws-sdk),
[CloudWatch Logs](clients/cloudwatch-logs/README.md#differences-with-the-aws-sdk), the
[credentials](credential-providers/README.md#differences-with-the-aws-sdk) and
[NodeHttpHandler](node-http-handler/README.md) have their own ones.

These options are **ignored, without an error**:

| Option                                                      | What happens                                                       |
| ----------------------------------------------------------- | ------------------------------------------------------------------ |
| `logger`                                                    | Nothing is logged                                                  |
| `headers` of an `endpoint`                                  | They are not sent                                                  |
| `customUserAgent`                                           | The requests do not have the user agent of the AWS SDK             |
| The options of a handler in `requestHandler`, except for S3 | `{ requestTimeout: 1000 }` has no effect: pass a `NodeHttpHandler` |

These are missing:

- `middlewareStack`, callbacks and the schemas (`ListTopics$`). `$Command` and `__Client` are the classes that the commands and
  the clients extend, for `instanceof`: `$Command` has no `classBuilder`
- `getDefaultRoleAssumer`, `getDefaultRoleAssumerWithWebIdentity` and `decorateDefaultCredentialProvider` of STS
- The paginators and waiters as methods of `SNS` or `S3`: use the functions
- The strategies of the first version, which only have `retry`: `retryStrategy` refuses them with a `TypeError`
- `amz-sdk-invocation-id` and `amz-sdk-request` in the requests to SSO, and in `CreateSession` of S3

These are different on purpose:

- A list with `undefined` or `null` is refused with a `TypeError`, before any request. The AWS SDK leaves them out:
  `DescribeInstances` with `InstanceIds: [undefined]` would give all the instances. In a map, an entry
  without a value is left out by both.
- A date in `Retry-After` is compared with the corrected clock. The AWS SDK uses the one of the computer: when it is
  late, the wait is too long, and when it is ahead, too short.
- `content-length` is not signed, since `fetch` writes it, and `x-amz-content-sha256` is only sent to S3 and Route 53. The AWS SDK
  signs both. The other headers that a proxy may change, such as `cache-control`, are left out of the signature by both.
- A waiter which is aborted cancels its request. The AWS SDK leaves it, and sends it again if it fails. With a signal which
  is already aborted, a waiter does not send anything, where the AWS SDK waits for the first answer.
- A waiter makes its last attempt 500 ms before the end of `maxWaitTime`, where the AWS SDK sends requests without
  a pause. It does not log a warning when the answers are 403.
- With any `NodeHttp2Handler`, a stream with a checksum can be sent. The AWS SDK fails with its own one: it adds
  `transfer-encoding`, which HTTP/2 refuses.
- An `endpoint` in parts may be `{ protocol: "https", hostname, path: "v1" }`. The AWS SDK needs `https:`, and adds
  a path without `/` to the hostname: the request goes to another host.
- The exceptions keep the `cause` of their options, where the AWS SDK drops it. The types refuse it, as the ones of the
  AWS SDK.
- `error instanceof NotFoundException` needs an instance of this very class. The AWS SDK also accepts an error with the
  same `name`, `$fault` and `$metadata`, such as the one of another copy of the client: compare its `name`. The
  exceptions have no `isInstance` and no `shapeId`.
- An `EndpointError` is an `Error` with this `name`. The AWS SDK has a class for it, which its clients do not export.
- With an `endpoint`, the requests of IAM, Account, Organizations, CloudFront and Route 53 are signed for the region which
  serves them, `us-east-1`. The AWS SDK signs them for the region of the client.
- The regions `aws-global`, `aws-cn-global` and `aws-us-gov-global` are not supported: use a real one.
- The errors of EC2, IAM, SNS and STS have the `requestId` of the answer when it is not in its headers, and all the
  fields of the answer. The AWS SDK leaves out the ones which are not in the model of an exception.
- An answer 200 which is valid XML, but not the one of the operation, is an error for EC2, IAM, SNS and STS. The AWS SDK gives
  an empty result. An answer 200 with only `null` is an empty result for the services in JSON, where the AWS SDK has
  a `TypeError`.
- The message of an answer which is not XML starts with `XML parse error`, and the rest is not the one of the AWS SDK.
- A union with a member which is not in the model, in an answer of ECS for example, is `{}`. The AWS SDK, and the types, have
  `$unknown`. The values of DynamoDB are kept as they are by both.
- An error of AWS without a message has `HTTP 403` as its message, where the AWS SDK has `UnknownError`.

## Workspaces

Run `npm ci` at the repository root to link the workspaces. To test or pack one client:

```sh
npm test --workspace @grucloud/aws-client-ec2
npm pack --workspace @grucloud/aws-client-ec2 --dry-run
```

## Release

1. Raise the version of the packages that changed. For a new minor version, also update
   the packages which depend on them, `^0.1.0` does not accept `0.2.0`.
2. Run `npm install` to update the lock file, commit, and push `main`.
3. Push a tag, `v0.2.0` for instance. [publish.yml](.github/workflows/publish.yml) runs the
   checks, then `npm run release:publish`.

The script publishes the versions which npm does not have, the dependencies first. After a
failure, run the workflow again. `npm run release:publish -- --dry-run` publishes nothing.

The first version of a package is published by hand, with `npm login` and
`npm run release:publish`, since npm only trusts a workflow for a package that exists. Then, for each package:

```sh
npm trust github @grucloud/aws-client-core --repo grucloud/aws-client --file publish.yml --allow-publish
```

## Development

See the [EC2 and S3 size benchmark](benchmark/README.md) for isolated install sizes,
bundled examples and tree shaking results.

Each client has its own `test/` directory. Run one suite with, for example,
`node --test clients/ec2/test/*.test.js`. Shared mock helpers live in `test/`.

Run `npm ci`, `npm run lint` and `npm run test:coverage`. Tests use mock
responses and fake credentials. Coverage thresholds apply to runtime JavaScript.

The `sdk.test.js` files compare each client with the AWS SDK, without network.
Both send the same input and decode the same answer, for every operation. The
endpoints and the signature scopes are compared in every AWS partition.

`test/types.test.js` compares each type with the one of the AWS SDK, with the compiler of TypeScript. The
differences are listed in the test. `test/types/sample.ts` has to compile with both.

### AWS Emulator integration tests

Run `npm run test:emulator` from the workspace root. This requires Node.js 26
and a running local Docker daemon. The suite uses `@grucloud/docker-client`
to discover the Docker socket and manage containers. It uses the local `aws-emulator` image or
builds it from `test/emulator/Dockerfile` on first use.

The suite starts one AWS Emulator on `https://127.0.0.1:9297` and runs the
tests of each client sequentially. It reads the emulator credentials
and CA certificate from `~/.aws/emulator/9297/`. Each test cleans up the
resources it creates. Teardown stops the container even if a test fails.
If an emulator was already running, the suite reuses it and leaves it running.

### Rebuild service schemas

```sh
npm run download  # Download all original Smithy models
npm run compile   # Compile all local models offline
```

To update a single service, use `npm run download -- sns` followed by
`npm run compile -- sns`.

Both commands discover clients from `clients/*/package.json`. Download reads
each client's `awsApiVersion`, fetches its model from
[aws/api-models-aws](https://github.com/aws/api-models-aws), saves it to
`clients/<service>/smithy.json`, and updates SHA-256 checksums in `NOTICE`.
Git and npm packages exclude the raw files.

Compile writes `operations.js`, `v3.js` and `v3.d.ts` in `clients/<service>/`, and the types in
`types/<service>.d.ts`. The package of the client has the first three, and the tests compare each operation of `operations.js` with the AWS SDK.
To use an alternative local file, run
`npm run compile -- ec2 /path/to/ec2-2016-11-15.json`.

### Schema format

The compiler stores repeated structures in an optional `shapes` array.
Negative integers refer to entries in this array (`-1` selects the first,
`-2` the second). A reference can replace a whole operation or a nested
structure. The compiler converts references to private JavaScript constants in dependency order.
Small values such as `[0]` stay inline.

A field labeled `Key:wireName`
uses the JS key on the left and the protocol name on the right. Each operation pairs input and output structures. Single-element
arrays describe lists, with the name of their elements as second item when it is not `member`: `[0, "Tag"]` is sent as
`Tags.Tag.1`. Triples describe maps by key name, value name and
value shape. Scalars use 0 for strings and enums, 1 for integers, 2 for booleans,
3 for timestamps and 4 for blobs. An operation of the REST-JSON protocol has its path as
third element. There, 3 is a number of seconds and 5 an ISO 8601 date.

In JSON, `"json"` marks a string containing JSON that the SDK parses on demand with `deserializeJSON()`.
In JSON, 7 is the structure which contains the field: a value of DynamoDB contains other values. 8 is the structure which
contains this one, and so on.

An operation of AWS JSON may have options as third element: `events`, described below, and `hostPrefix`, which is added to
the name of the host.

The `protocol` of the model is `awsJson1_0`, `awsJson1_1` or `restJson1`. `target` is the prefix of the
header `x-amz-target`. `queryCompatible` is for SQS, whose errors have the codes of AWS Query: `errors` gives their names.
`errorShapes` has the fields of the errors which need a conversion, or
which are in a header. Without a `protocol`, the format of the operations tells which one it is.

An operation of `restJson1` is an object, with the same sections as the ones of REST-XML below:

```json
{
  "http": ["POST", "/2015-03-31/functions/{FunctionName}/invocations"],
  "input": { "query": { "Qualifier": 0 }, "payload": ["Payload", 4] },
  "output": { "status": "StatusCode", "payload": ["Payload", 4] }
}
```

`body` is the shape of the JSON, `payload` the field which is the whole body, `status` the
field with the status of the answer, and `queryMap` the field with names and values for the query string.
A third value of `"stream"` in a REST-JSON payload, as in `["Body", 4, "stream"]`, tells the v3 client
to return a readable stream without buffering the response.

`events`, in an output of both REST protocols, or in the options of AWS JSON, is for an answer in several parts
(`application/vnd.amazon.eventstream`): the field, and the events by name. The shape of an event is
the one of its body, or `["Payload", 4]` when one field is the whole body:

```json
{
  "events": [
    "EventStream",
    {
      "PayloadChunk": ["Payload", 4],
      "InvokeComplete": { "ErrorCode": 0, "ErrorDetails": 0, "LogResult": 0 }
    }
  ]
}
```

An operation of the REST-XML protocol is an object, which tells where each field goes:

```json
{
  "http": ["PUT", "/{Bucket}/{Key+}", "tagging"],
  "input": {
    "query": { "VersionId:versionId": 0 },
    "headers": { "ContentMD5:Content-MD5": 0 },
    "payload": [
      "Tagging",
      { "TagSet": [{ "Key": 0, "Value": 0 }, "Tag"] },
      "Tagging"
    ]
  },
  "output": { "headers": { "VersionId:x-amz-version-id": 0 } },
  "checksum": true
}
```

- `http`: the method, the path and the constant part of the query string.
- `query`, `headers`: the fields by place. `prefix` is the field for the other headers with
  this prefix, such as `["Metadata", "x-amz-meta-"]`.
- `payload`: the field which is the whole body, its shape and the name of the root element.
- `body`: the shape of the root element. In an input, `root` is the name of this element.
- `checksum`: S3 refuses the request without a checksum.
- `directory`: for a directory bucket, `control` is an operation at the endpoint of the region, and
  `credentials` one at the endpoint of the zone, without a session.
- `unwrapped`: the text of the root element is the value.

A list has the name of its elements, empty when they have no parent element. The name of an XML
attribute starts with `@`. In a header, 6 is an HTTP date.
