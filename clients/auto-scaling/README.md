# @grucloud/aws-client-auto-scaling

AWS Auto Scaling client for Node.js. Tested on Node.js 26.

```js
import {
  autoScaling,
  DescribeAccountSettings,
} from "@grucloud/aws-client-auto-scaling";

const client = autoScaling({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { Settings } = await client(DescribeAccountSettings);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-auto-scaling`, import `AutoScaling`, `AutoScalingClient` and the commands from
`@grucloud/aws-client-auto-scaling/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-auto-scaling @grucloud/credential-providers
```
