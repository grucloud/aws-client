# @grucloud/aws-client-resource-explorer-2

AWS Resource Explorer 2 client for Node.js. Tested on Node.js 26.

```js
import {
  resourceExplorer2,
  ListIndexes,
} from "@grucloud/aws-client-resource-explorer-2";

const client = resourceExplorer2({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { Indexes } = await client(ListIndexes);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-resource-explorer-2`, import `ResourceExplorer2`, `ResourceExplorer2Client` and the commands from
`@grucloud/aws-client-resource-explorer-2/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-resource-explorer-2 @grucloud/credential-providers
```
