# @grucloud/aws-client-batch

AWS Batch client for Node.js. Tested on Node.js 26.

```js
import { batch, ListConsumableResources } from "@grucloud/aws-client-batch";

const client = batch({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { consumableResources } = await client(ListConsumableResources);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-batch`, import `Batch`, `BatchClient` and the commands from
`@grucloud/aws-client-batch/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-batch @grucloud/credential-providers
```
