# @grucloud/aws-client-mediastore

AWS MediaStore client for Node.js. Tested on Node.js 26.

```js
import { mediastore, ListContainers } from "@grucloud/aws-client-mediastore";

const client = mediastore({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { Containers } = await client(ListContainers);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-mediastore`, import `MediaStore`, `MediaStoreClient` and the commands from
`@grucloud/aws-client-mediastore/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-mediastore @grucloud/credential-providers
```
