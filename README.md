# aws-client

AWS clients for Node.js, about 20x smaller to install than the AWS SDK v3, and [compatible with it](#replace-the-aws-sdk).

| Installed size | GruCloud | AWS SDK v3 |                 |
| -------------- | -------: | ---------: | --------------: |
| EC2            | 1,183 kB |  24,886 kB | **21x smaller** |
| S3             |   475 kB |   8,859 kB | **19x smaller** |

See [the benchmark](benchmark/README.md) for 10 services and the bundled sizes, and [the gaps](GAPS.md) for the remaining differences with the AWS SDK.

Each service is its own npm package, so you install only the ones you use.

[Supported services](SERVICES.md) lists each package, its factory, operation count and protocol.

The packages have the same names as in the AWS SDK: `@aws-sdk/client-route-53` is `@grucloud/aws-client-route-53`.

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
Bundlers can discard the operations you do not import. [`s3Presigner`](clients/s3/README.md#signed-urls) is called the same way.

A request is sent once: retries and pagination are up to you. The `v3` entry point has both.

### Region and credentials

Use a credentials object or an async provider.
To use the profiles of `~/.aws`, install [@grucloud/credential-providers](credential-providers/README.md)
and [@grucloud/node-config-provider](node-config-provider/README.md).
They work with both entry points, and with the clients of the AWS SDK.

```sh
npm install @grucloud/credential-providers @grucloud/node-config-provider
```

```js
import { sns } from "@grucloud/aws-client-sns";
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

See [the function API](FUNCTION_API.md) for the input values, the errors, retries and pagination, how the credentials are kept, and local testing.

## Replace the AWS SDK

Each client has a `v3` entry point with the classes of the AWS SDK v3. It needs
`@grucloud/credential-providers`, which reads the region, the credentials and the other settings from the environment and `~/.aws`:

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

With a bundler, an alias avoids changing the imports. For example, with esbuild:

```sh
esbuild app.js --bundle --platform=node --alias:@aws-sdk/client-sns=@grucloud/aws-client-sns/v3
```

An alias of npm, `npm:@grucloud/aws-client-sns`, does not work: it gives the function API, not `/v3`.

See [the v3 entry point](V3.md) for the configuration, credentials, retries, HTTP handlers, S3, pages, waiters and middleware.

The types of TypeScript are in another package, for the `v3` entry points, and `document` and `util` of DynamoDB. See
[@grucloud/aws-client-types](types/README.md):

```sh
npm install --save-dev @grucloud/aws-client-types
```

`@aws-sdk/lib-dynamodb` and `@aws-sdk/util-dynamodb` are replaced by
`@grucloud/aws-client-dynamodb/document` and `@grucloud/aws-client-dynamodb/util`, see
[the document client](clients/dynamodb/README.md#document-client).

### Differences with the AWS SDK

See [SDK compatibility gaps](GAPS.md) for ignored options, missing APIs, behavior differences and service-specific notes.

## Contributing

See the [development guide](DEVELOPMENT.md) and [how to release](RELEASING.md).
