# aws-client

AWS Query clients for SNS, EC2, IAM and STS built with riocuru, native fetch, Web Crypto and saxes.
Tested on Node.js 26. Each service is an independent npm workspace package.
Installing one client includes its schema and the shared `@grucloud/aws-client-core` runtime.
The workspace root is private.

| Import                   | Factory | Operations |
| ------------------------ | ------- | ---------: |
| @grucloud/aws-client-sns | sns     |         42 |
| @grucloud/aws-client-ec2 | ec2     |        869 |
| @grucloud/aws-client-iam | iam     |        210 |
| @grucloud/aws-client-sts | sts     |         15 |

Each folder in `clients/` contains the service factory and its compiled Smithy JSON.
Shared signing, serialization and XML handling live in `src/`. The counts describe
model coverage. Only representative operations have been tested for EC2, IAM and STS.

```js
import { sns } from "@grucloud/aws-client-sns";

const config = {
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
};
const client = sns(config);
const { Topics, NextToken } = await client("ListTopics");
```

Use a credentials object or an async provider called per request. Pass an optional
third argument `{ abortSignal }`. For local testing, supply a trusted endpoint
origin or a custom fetch implementation. Each request sends credentials-related
headers to that endpoint. Use HTTPS outside local tests.

## Optional SNS v3 adapter

```js
import { SNS, SNSClient, ListTopicsCommand } from "@grucloud/aws-client-sns/v3";

await new SNS(config).listTopics({});
await new SNSClient(config).send(new ListTopicsCommand({}));
```

The adapter provides promise-based methods and command constructors for all
42 operations. It does not implement SDK middleware, automatic retries, the
default credential chain, paginators, or specialized endpoint resolution.
Pass pagination tokens explicitly. Errors expose the wire code as name.
Browser support depends on runtime APIs and endpoint CORS and is untested.

## Workspaces

Run `npm ci` at the repository root to link the workspaces. To test or pack one client:

```sh
npm test --workspace @grucloud/aws-client-ec2
npm pack --workspace @grucloud/aws-client-ec2 --dry-run
```

Release `@grucloud/aws-client-core` before the service packages that depend on it.

## Development

Each client has its own `test/` directory. Run one suite with, for example,
`node --test clients/ec2/test/*.test.js`. Shared mock helpers live in `test-support/`.

Run `npm ci`, `npm run lint` and `npm run test:coverage`. Tests use mock
responses and fake credentials. Coverage thresholds apply to runtime JavaScript.

### Rebuild service schemas

```sh
npm run schema         # all services in parallel
npm run schema -- sns  # one service: ec2, iam, sns or sts
```

The compiler discovers services from `clients/*/package.json`. Each client declares
its AWS model date in `awsApiVersion`, independently of its npm package version.
The compiler downloads the service models from the main branch of
[aws/api-models-aws](https://github.com/aws/api-models-aws). It builds all selected
schemas in memory before writing any files, formats them with Prettier, and
records the downloaded SHA-256 checksums in `NOTICE`. Review changes to both
`clients/` and `NOTICE` when upstream models change.

For offline compilation, use `npm run schema -- ec2 /path/to/ec2-2016-11-15.json`
or `npm run schema -- /path/to/sns.json` for SNS. Local builds leave `NOTICE`
unchanged.

### Schema format

A field labeled `Key:wireName`
uses the JS key on the left and the protocol name on the right. Each operation pairs input and output structures. Single-element
arrays describe lists and triples describe maps by key name, value name and
value shape. Scalars use 0 for strings and enums, 1 for integers, 2 for booleans,
3 for timestamps and 4 for blobs.
