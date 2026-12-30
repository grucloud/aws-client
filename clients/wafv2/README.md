# @grucloud/aws-client-wafv2

AWS WAFV2 client for Node.js. Tested on Node.js 26.

```js
import { wafv2, ListWebACLs } from "@grucloud/aws-client-wafv2";

const client = wafv2({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { WebACLs } = await client(ListWebACLs, { Scope: "REGIONAL" });
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-wafv2`, import `WAFV2`, `WAFV2Client` and the commands from
`@grucloud/aws-client-wafv2/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-wafv2 @grucloud/credential-providers
```
