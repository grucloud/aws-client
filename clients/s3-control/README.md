# @grucloud/aws-client-s3-control

AWS S3 Control client for Node.js. Tested on Node.js 26.

```js
import { s3Control, ListAccessPoints } from "@grucloud/aws-client-s3-control";

const client = s3Control({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

await client(ListAccessPoints, { AccountId: "123456789012" });
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-s3-control`, import `S3Control`, `S3ControlClient` and the commands from
`@grucloud/aws-client-s3-control/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-s3-control @grucloud/credential-providers
```
