# aws-client

AWS clients for S3, SNS, EC2, IAM, STS and Account Management built with riocuru, native fetch, Web Crypto and saxes.
Tested on Node.js 26. Each service is an independent npm workspace package.
Installing one client includes its schema and the shared `@grucloud/aws-client-core` runtime.
The workspace root is private.

| Import                       | Factory | Operations |
| ---------------------------- | ------- | ---------: |
| @grucloud/aws-client-s3      | s3      |        111 |
| @grucloud/aws-client-sns     | sns     |         42 |
| @grucloud/aws-client-ec2     | ec2     |        869 |
| @grucloud/aws-client-iam     | iam     |        210 |
| @grucloud/aws-client-sts     | sts     |         15 |
| @grucloud/aws-client-account | account |         21 |

Each folder in `clients/` contains the service factory and its compiled Smithy JSON.
Shared signing, serialization, XML and JSON handling live in `src/`.
S3 uses the REST-XML protocol, Account REST-JSON, the others AWS Query. The core does not support
the REST-JSON operations with parameters in the path, the query string or the headers. The counts describe
model coverage. Only representative operations have been tested for S3, EC2, IAM and STS.
See [the README of S3](clients/s3/README.md) for what its client does not support.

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
has a `NodeHttpHandler` with a connection timeout and a limit of connections.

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

Each client has its own `test/` directory. Run one suite with, for example,
`node --test clients/ec2/test/*.test.js`. Shared mock helpers live in `test/`.

Run `npm ci`, `npm run lint` and `npm run test:coverage`. Tests use mock
responses and fake credentials. Coverage thresholds apply to runtime JavaScript.

The `sdk.test.js` files compare each client with the AWS SDK, without network.
Both send the same input and decode the same answer, for every operation. The
endpoints and the signature scopes are compared in every AWS partition.

### AWS Emulator integration tests

Run `npm run test:emulator` from the workspace root. This requires Node.js 26
and a running local Docker daemon. The suite uses `@grucloud/docker-client`
to discover the Docker socket and manage containers. It uses the local `aws-emulator` image or
builds it from `test/emulator/Dockerfile` on first use.

The suite starts one AWS Emulator on `https://127.0.0.1:9297` and runs the
Account, EC2, IAM, S3, SNS and STS tests sequentially. It reads the emulator credentials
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

Compile reads the local files and writes formatted, tracked schemas to
`clients/<service>/<service>.json`. To use an alternative local file, run
`npm run compile -- ec2 /path/to/ec2-2016-11-15.json`.

### Schema format

The compiler stores repeated structures in an optional `shapes` array.
Negative integers refer to entries in this array (`-1` selects the first,
`-2` the second). A reference can replace a whole operation or a nested
structure. The runtime resolves and caches these as operations are used.
Small values such as `[0]` stay inline.

A field labeled `Key:wireName`
uses the JS key on the left and the protocol name on the right. Each operation pairs input and output structures. Single-element
arrays describe lists and triples describe maps by key name, value name and
value shape. Scalars use 0 for strings and enums, 1 for integers, 2 for booleans,
3 for timestamps and 4 for blobs. An operation of the REST-JSON protocol has its path as
third element. There, 3 is a number of seconds and 5 an ISO 8601 date.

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
- `body`, in an output: the shape of the root element.
- `checksum`: S3 refuses the request without a checksum.
- `unwrapped`: the text of the root element is the value.

A list has the name of its elements, empty when they have no parent element. The name of an XML
attribute starts with `@`. In a header, 6 is an HTTP date.
