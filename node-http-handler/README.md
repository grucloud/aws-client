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

When the stream of a body fails or is closed, the request is rejected at once with its error.
`@smithy/node-http-handler` 4.14.2 never answers.

`requestTimeout`, in milliseconds, is the time until the answer, without its body. It includes the time
to wait for a free connection. A request may have its own: `client.send(command, { requestTimeout: 1e3 })`.

Other options of the Smithy handler, such as `socketTimeout`, are ignored. HTTP/2 is not supported.
