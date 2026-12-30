# @grucloud/aws-client-eventbridge

AWS EventBridge client for Node.js. Tested on Node.js 26.

```js
import {
  eventbridge,
  ListApiDestinations,
} from "@grucloud/aws-client-eventbridge";

const client = eventbridge({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { ApiDestinations } = await client(ListApiDestinations);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-eventbridge`, import `EventBridge`, `EventBridgeClient` and the commands from
`@grucloud/aws-client-eventbridge/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-eventbridge @grucloud/credential-providers
```
