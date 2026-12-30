# @grucloud/aws-client-signer

AWS signer client for Node.js. Tested on Node.js 26.

```js
import { signer, ListSigningJobs } from "@grucloud/aws-client-signer";

const client = signer({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { jobs } = await client(ListSigningJobs);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-signer`, import `Signer`, `SignerClient` and the commands from
`@grucloud/aws-client-signer/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-signer @grucloud/credential-providers
```
