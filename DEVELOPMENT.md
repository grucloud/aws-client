# Development

Each folder in `clients/` contains the service factory and its operations, compiled from the Smithy model.
Shared signing, serialization, XML and JSON handling live in `aws-client-core/`.

Run `npm ci` at the repository root to link the workspaces. To test or pack one client:

```sh
npm test --workspace @grucloud/aws-client-ec2
npm pack --workspace @grucloud/aws-client-ec2 --dry-run
```

Run `npm run compileBenchmark` to regenerate the [size benchmark](benchmark/README.md) with the installed and bundled sizes.

Each client has its own `test/` directory. Run one suite with, for example,
`node --test clients/ec2/test/*.test.js`. Shared mock helpers live in `test/`.

Run `npm run lint` and `npm run test:coverage`. Tests use mock
responses and fake credentials. Coverage thresholds apply to runtime JavaScript.

The `sdk.test.js` files compare each client with the AWS SDK, without network.
Both send the same input and decode the same answer for shared operations.
After a mismatch, the tests retry with fields present in the installed SDK's
command schema. New local fields, operations and types generate `AWS SDK gap`
warnings. Missing local operations, mismatches on shared fields and incompatible
shared types still fail. Endpoint and signature checks remain strict in every
AWS partition.

`test/types.test.js` compares each type with the one of the AWS SDK, with the compiler of TypeScript. The
differences are listed in the test. `test/types/sample.ts` has to compile with both.

## AWS Emulator integration tests

Run `npm run test:emulator` from the workspace root. This requires Node.js 26
and a running local Docker daemon. The suite uses `@grucloud/docker-client`
to discover the Docker socket and manage containers. It uses the local `aws-emulator` image or
builds it from `test/emulator/Dockerfile` on first use.

The suite starts one AWS Emulator on `https://127.0.0.1:9297` and runs the
tests of each client sequentially. It reads the emulator credentials
and CA certificate from `~/.aws/emulator/9297/`. Each test cleans up the
resources it creates. Teardown stops the container even if a test fails.
If an emulator was already running, the suite reuses it and leaves it running.

## Rebuild service schemas

```sh
npm run download  # Download all original Smithy models
npm run compile   # Compile all local models offline
```

Download lists services whose schema SHA-256 changed since the previous
`NOTICE` snapshot, or prints `No schemas updated.`

To update a single service, use `npm run download -- sns` followed by
`npm run compile -- sns`.

Both commands discover clients from `clients/*/package.json`. Download reads
each client's `awsApiVersion`, fetches its model from
[aws/api-models-aws](https://github.com/aws/api-models-aws), saves it to
`clients/<service>/smithy.json`, and updates SHA-256 checksums in `NOTICE`.
Git and npm packages exclude the raw files.

Compile writes `operations.js`, `enums.js`, `v3.js` and `v3.d.ts` in `clients/<service>/`, and the types in
`types/<service>.d.ts`. The package of the client has the first four, and the tests compare each operation of `operations.js` with the AWS SDK.
To use an alternative local file, run
`npm run compile -- ec2 /path/to/ec2-2016-11-15.json`.

## Schema format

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
