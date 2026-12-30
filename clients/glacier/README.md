# @grucloud/aws-client-glacier

AWS Glacier client for Node.js. Tested on Node.js 26.

```js
import { glacier, ListVaults } from "@grucloud/aws-client-glacier";

const client = glacier({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { VaultList } = await client(ListVaults, { accountId: "-" });
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-glacier`, import `Glacier`, `GlacierClient` and the commands from
`@grucloud/aws-client-glacier/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-glacier @grucloud/credential-providers
```
