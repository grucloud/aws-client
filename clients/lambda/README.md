# @grucloud/aws-client-lambda

AWS Lambda client for Node.js. Tested on Node.js 26.

```js
import { lambda, ListFunctions } from "@grucloud/aws-client-lambda";

const client = lambda({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { Functions } = await client(ListFunctions);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-lambda`, import `Lambda`, `LambdaClient` and the commands from
`@grucloud/aws-client-lambda/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-lambda @grucloud/credential-providers
```

## Invoke a function

`Payload` takes text or bytes, and gives bytes, or `null` without content: for `InvocationType: "Event"`. With the `v3` entry point, they also have `transformToString`.
A function which fails does not reject: look at `FunctionError`.

```js
import { Invoke } from "@grucloud/aws-client-lambda";

const { Payload, FunctionError } = await client(Invoke, {
  FunctionName: "my-function",
  Payload: JSON.stringify({ id: 1 }),
});
const result = JSON.parse(new TextDecoder().decode(Payload));
```

## Read an answer as it comes

`InvokeWithResponseStream` gives its answer in several parts. `EventStream` is read once, and the connection is
closed when the loop stops before the end.

```js
import { InvokeWithResponseStream } from "@grucloud/aws-client-lambda";

const { EventStream } = await client(InvokeWithResponseStream, {
  FunctionName: "my-function",
});
const decoder = new TextDecoder();
for await (const { PayloadChunk, InvokeComplete } of EventStream) {
  if (PayloadChunk) {
    process.stdout.write(
      decoder.decode(PayloadChunk.Payload, { stream: true }),
    );
  }
  if (InvokeComplete?.ErrorCode) {
    console.error(InvokeComplete.ErrorCode, InvokeComplete.ErrorDetails);
  }
}
```

As with the AWS SDK, the request fails when the first part is an error. A later error is thrown by the loop.
