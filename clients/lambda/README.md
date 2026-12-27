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

For string action names and the full `operations` list, import from
`@grucloud/aws-client-lambda/all`. This includes the full schema.

To replace `@aws-sdk/client-lambda`, import `Lambda`, `LambdaClient` and the commands from
`@grucloud/aws-client-lambda/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).

## Invoke a function

`Payload` takes text or bytes, and gives bytes. With the `v3` entry point, they also have `transformToString`.
A function which fails does not reject: look at `FunctionError`.

```js
import { Invoke } from "@grucloud/aws-client-lambda";

const { Payload, FunctionError } = await client(Invoke, {
  FunctionName: "my-function",
  Payload: JSON.stringify({ id: 1 }),
});
const result = JSON.parse(new TextDecoder().decode(Payload));
```

## Differences with the AWS SDK

`InvokeWithResponseStream` is missing: its answer comes in several parts.
