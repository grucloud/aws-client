# @grucloud/aws-client-mediaconnect

AWS MediaConnect client for Node.js. Tested on Node.js 26.

```js
import { mediaconnect, ListFlows } from "@grucloud/aws-client-mediaconnect";

const client = mediaconnect({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { Flows } = await client(ListFlows);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-mediaconnect`, import `MediaConnect`, `MediaConnectClient` and the commands from
`@grucloud/aws-client-mediaconnect/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-mediaconnect @grucloud/credential-providers
```
