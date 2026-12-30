# @grucloud/aws-client-shield

AWS Shield client for Node.js. Tested on Node.js 26.

```js
import { shield, ListAttacks } from "@grucloud/aws-client-shield";

const client = shield({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { AttackSummaries } = await client(ListAttacks);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-shield`, import `Shield`, `ShieldClient` and the commands from
`@grucloud/aws-client-shield/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-shield @grucloud/credential-providers
```
