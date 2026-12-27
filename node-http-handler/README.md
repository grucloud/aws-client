# @grucloud/node-http-handler

`NodeHttpHandler` sends the requests of the AWS SDK clients with `node:http` and
`node:https`. It replaces the one of `@smithy/node-http-handler`, and of
`@aws-sdk/node-http-handler`, which is deprecated. Requires Node.js 26 or later.

```js
import { NodeHttpHandler } from "@grucloud/node-http-handler";
import { SNSClient } from "@aws-sdk/client-sns";

const requestHandler = new NodeHttpHandler({ connectionTimeout: 5e3 });
const client = new SNSClient({ requestHandler });
```

| Option                    | Default                                                                             |
| ------------------------- | ----------------------------------------------------------------------------------- |
| `connectionTimeout`       | 30000                                                                               |
| `httpAgent`, `httpsAgent` | An `Agent` with `maxSockets: 50`, and `timeout: 4000` to close the idle connections |
| `requestTimeout`          | None                                                                                |
| `throwOnRequestTimeout`   | `false`: a warning after `requestTimeout`, as `@smithy/node-http-handler`           |
| `logger`                  | `console`, for this warning                                                         |

The connection timeout, in milliseconds, is the time to open a connection, TLS
handshake included. It does not include the time to wait for a free connection,
which `@smithy/node-http-handler` 4.14.2 counts, nor the time of the response. The
error is named `TimeoutError`.

`connectionTimeout: 0` is without a limit.

`httpAgent` and `httpsAgent` are an `Agent`, or its options, which are added to the default ones:
`{ httpsAgent: { maxSockets: 200 } }`. The options of the handler may come from a function, async or not:
`new NodeHttpHandler(async () => ({ requestTimeout: 1e3 }))`.

`maxSockets` is per address: the other requests wait for a free connection. Share
one handler, or its agents, between clients to share the connections.

A lost connection is named `TimeoutError`, so that the AWS SDK tries again.
With `Expect: 100-continue`, the body is sent once the server agrees, or after a
second without an answer.

When the stream of a body fails or is closed, the request is rejected at once with its error, see
[below](#a-stream-which-fails).

`requestTimeout`, in milliseconds, is the time until the answer, without its body. It includes the time
to wait for a free connection. A request may have its own: `client.send(command, { requestTimeout: 1e3 })`.

`abortSignal` cancels a request: an `AbortSignal`, the one of a package such as `abort-controller`, or
`{ aborted, onabort }`. The request is rejected with an `AbortError`, as `@smithy/node-http-handler` does: the reason of the signal is its
`cause` when it is an error, or its message.

Other options of the Smithy handler, such as `socketTimeout`, are ignored. HTTP/2 is not supported.

## A stream which fails

The stream of an upload may fail before its end, when a file cannot be read for example. With this
handler, `send` is rejected with the error of the stream:

```js
import { Readable } from "node:stream";
import { S3Client, PutObjectCommand } from "@aws-sdk/client-s3";
import { NodeHttpHandler } from "@grucloud/node-http-handler";

const client = new S3Client({ requestHandler: new NodeHttpHandler() });

async function* chunks() {
  yield Buffer.from("aaa");
  throw new Error("boom");
}

try {
  await client.send(
    new PutObjectCommand({
      Bucket: "my-bucket",
      Key: "key",
      Body: Readable.from(chunks()),
      ContentLength: 10,
    }),
  );
} catch (error) {
  console.error(error.message); // boom
}
```

With its own handler, the AWS SDK does not give this error. Tested with `@aws-sdk/client-s3` 3.1197.0,
`@smithy/node-http-handler` 4.14.2 and Node.js 26.15.1, with a stream which fails after its first chunk:

| `requestChecksumCalculation` | `error` listener on the stream | AWS SDK                                           | With this handler |
| ---------------------------- | ------------------------------ | ------------------------------------------------- | ----------------- |
| Default                      | No                             | The process stops with an unhandled `error` event | Rejected          |
| Default                      | Yes                            | The process stops with an unhandled `error` event | Rejected          |
| `WHEN_REQUIRED`              | No                             | The process stops with an unhandled `error` event | Rejected          |
| `WHEN_REQUIRED`              | Yes                            | `send` never ends                                 | Rejected          |

The handler of the AWS SDK sends the stream with `body.pipe(request)`, and `pipe` does not give the errors
of its source to the request. It is reported in
[aws-sdk-js-v3#5275](https://github.com/aws/aws-sdk-js-v3/issues/5275), and
[smithy-typescript#2272](https://github.com/smithy-lang/smithy-typescript/issues/2272) is a similar one, in
the checksum of a stream.
