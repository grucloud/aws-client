# @grucloud/aws-client-glue

AWS Glue client for Node.js. Tested on Node.js 26.

```js
import { glue, GetDatabases } from "@grucloud/aws-client-glue";

const client = glue({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { DatabaseList } = await client(GetDatabases);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-glue`, import `Glue`, `GlueClient` and the commands from
`@grucloud/aws-client-glue/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-glue @grucloud/credential-providers
```
