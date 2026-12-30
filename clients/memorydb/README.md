# @grucloud/aws-client-memorydb

AWS MemoryDB client for Node.js. Tested on Node.js 26.

```js
import { memorydb, DescribeClusters } from "@grucloud/aws-client-memorydb";

const client = memorydb({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { Clusters } = await client(DescribeClusters);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-memorydb`, import `MemoryDB`, `MemoryDBClient` and the commands from
`@grucloud/aws-client-memorydb/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-memorydb @grucloud/credential-providers
```
