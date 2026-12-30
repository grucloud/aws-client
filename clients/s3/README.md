# @grucloud/aws-client-s3

AWS S3 client for Node.js. Tested on Node.js 26.

```js
import { s3, GetObject, PutObject } from "@grucloud/aws-client-s3";

const client = s3({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const Bucket = "my-bucket";
const Key = "docs/hello.txt";

await client(PutObject, {
  Bucket,
  Key,
  Body: "hello",
  ContentType: "text/plain",
});

const { Body } = await client(GetObject, { Bucket, Key });

const text = new TextDecoder().decode(Body);
```

You can also supply an async credentials provider. Pagination and retries are managed by the caller.

The bucket is in the host name. It is in the path with a custom `endpoint`, or when its name has a dot.

With the `v3` entry point, `useAccelerateEndpoint: true` sends the requests for a bucket to `s3-accelerate.amazonaws.com`.
[Enable it](https://docs.aws.amazon.com/AmazonS3/latest/userguide/transfer-acceleration.html) on the bucket before. As in the
AWS SDK, it gives an `EndpointError` with a name which has a dot, a directory bucket, `forcePathStyle`, `useFipsEndpoint`,
an `endpoint`, or in China.

## Signed URLs

Anyone with the URL can make the request, for `expiresIn` seconds, 900 by default and
604800, one week, at most:

```js
import { s3Presigner, GetObject } from "@grucloud/aws-client-s3";

const presign = s3Presigner({ region, credentials });

const url = await presign(GetObject, { Bucket, Key }, { expiresIn: 3600 });
```

The input cannot have a field sent in the body or in a header, `Range` for instance.

## Query an object

`SelectObjectContent` gives its answer in several parts. `Payload` is read once, and the connection is closed
when the loop stops before the end. S3 only accepts it for the accounts which already used it before July 2024.

```js
import { SelectObjectContent } from "@grucloud/aws-client-s3";

const { Payload } = await client(SelectObjectContent, {
  Bucket,
  Key: "users.csv",
  Expression: "SELECT s.name FROM S3Object s",
  ExpressionType: "SQL",
  InputSerialization: { CSV: { FileHeaderInfo: "USE" } },
  OutputSerialization: { JSON: {} },
});
const decoder = new TextDecoder();
for await (const { Records } of Payload) {
  if (Records) {
    process.stdout.write(decoder.decode(Records.Payload, { stream: true }));
  }
}
```

## Directory buckets

The buckets of S3 Express One Zone, such as `my-bucket--use1-az4--x-s3`, work as the other ones: the client
finds their endpoint, and creates the session which signs the requests for their objects. A session is kept for
the next requests, and replaced a minute before it expires.

```js
import { GetObject, ListDirectoryBuckets } from "@grucloud/aws-client-s3";

const { Buckets } = await client(ListDirectoryBuckets, {});
const { Body } = await client(GetObject, {
  Bucket: "my-bucket--use1-az4--x-s3",
  Key,
});
```

`disableS3ExpressSessionAuth: true` signs with your credentials instead, without a session. The `v3` entry point
also reads `AWS_S3_DISABLE_EXPRESS_SESSION_AUTH`, and `s3_disable_express_session_auth` in the profile.

## Differences with the AWS SDK

The first three do not apply to the `v3` entry point.

- `Body` is a string or bytes in an input, a `Uint8Array` in an output. There are no streams:
  the object is in memory. Use the multipart operations for large objects.
- `Expires` is a `Date` in an input, a string in an output.
- The only checksum computed is SHA-256, when S3 needs one or with `ChecksumAlgorithm: "SHA256"`.
  For another algorithm, pass its value, `ChecksumCRC32` for instance.
- With the `v3` entry point, a stream is sent as it is read when its length is known: pass `ContentLength`
  if it is not a file. Otherwise it is read before, and the object is in memory.
- Only the `v3` entry point verifies the checksum of an object.
  When S3 gives several ones, it verifies the first of `SHA256`, `SHA1`, `CRC32`, `CRC32C` and `CRC64NVME`, as the AWS SDK does.
- The `v3` entry point also computes and verifies `SHA512` and XXHASH. The AWS SDK refuses them, and refuses to read
  such an object, unless its option `checksumAlgorithms` has an implementation. Here, this option only takes the algorithms that S3 has.
- An object with a `Content-Encoding` such as `gzip` is given as it is by the `v3` entry point, and
  decompressed by the other one, which uses `fetch`. With the option `fetch`, `v3` decompresses it too, and
  does not verify its checksum.
- The client has to be in the region of the bucket. Otherwise, S3 answers `PermanentRedirect`. With the `v3`
  entry point and `followRegionRedirects: true`, the request is sent again to the region of the bucket,
  except for a stream which is already read.
- S3 may answer 200, then fail: the body is an error, or nothing for `CopyObject`, `UploadPartCopy` and
  `CompleteMultipartUpload`. The error has the status 503, and the `v3` entry point sends the request
  again, as the AWS SDK does.
- A key with a segment `.` or `..` is refused, since a URL cannot have one.

With the `v3` entry point, these are also different from the AWS SDK:

- With an `endpoint`, the bucket is in the path, as with `forcePathStyle: true`. The AWS SDK puts it in the name of the host.
- With `responseChecksumValidation: "WHEN_REQUIRED"`, `GetObject` does not send the checksum of its empty body.
- An operation without output, such as `DeleteBucket`, also fails when S3 answers 200 with an error.
  The AWS SDK takes it for a success.

These ones may be a surprise, and are the same as in the AWS SDK:

- `Metadata: { a: undefined, b: null }` sends the texts `undefined` and `null`.
- An answer without a body, as for `HeadObject`, is only named for 404: `NotFound`. The other ones, 403 or 304 for
  instance, are named `Unknown`: read `error.$metadata.httpStatusCode`.

Access points and S3 Object Lambda (`WriteGetObjectResponse`) are not supported.

To replace `@aws-sdk/client-s3`, import `S3`, `S3Client` and the commands from
`@grucloud/aws-client-s3/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-s3 @grucloud/credential-providers
```
