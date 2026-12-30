# @grucloud/aws-client-appflow

AWS AppFlow client for Node.js. Tested on Node.js 26.

```js
import { appflow, ListFlows } from "@grucloud/aws-client-appflow";

const client = appflow({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { flows } = await client(ListFlows);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-appflow`, import `Appflow`, `AppflowClient` and the commands from
`@grucloud/aws-client-appflow/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-appflow @grucloud/credential-providers
```
