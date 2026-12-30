# @grucloud/aws-client-inspector2

AWS Inspector2 client for Node.js. Tested on Node.js 26.

```js
import {
  inspector2,
  ListAccountPermissions,
} from "@grucloud/aws-client-inspector2";

const client = inspector2({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { permissions } = await client(ListAccountPermissions);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-inspector2`, import `Inspector2`, `Inspector2Client` and the commands from
`@grucloud/aws-client-inspector2/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-inspector2 @grucloud/credential-providers
```
