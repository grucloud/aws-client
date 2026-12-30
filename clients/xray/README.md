# @grucloud/aws-client-xray

AWS X-Ray client for Node.js. Tested on Node.js 26.

```js
import { xray, GetGroups } from "@grucloud/aws-client-xray";

const client = xray({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { Groups } = await client(GetGroups);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-xray`, import `XRay`, `XRayClient` and the commands from
`@grucloud/aws-client-xray/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-xray @grucloud/credential-providers
```
