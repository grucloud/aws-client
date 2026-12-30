# @grucloud/aws-client-macie2

AWS Macie2 client for Node.js. Tested on Node.js 26.

```js
import { macie2, ListFindings } from "@grucloud/aws-client-macie2";

const client = macie2({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { findingIds } = await client(ListFindings);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-macie2`, import `Macie2`, `Macie2Client` and the commands from
`@grucloud/aws-client-macie2/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-macie2 @grucloud/credential-providers
```
