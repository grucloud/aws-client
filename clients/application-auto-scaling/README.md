# @grucloud/aws-client-application-auto-scaling

AWS ApplicationAutoScaling client for Node.js. Tested on Node.js 26.

```js
import { applicationAutoScaling, DescribeScalableTargets } from "@grucloud/aws-client-application-auto-scaling";

const client = applicationAutoScaling({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { ScalableTargets } = await client(DescribeScalableTargets, {
  ServiceNamespace: "ecs",
});
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-application-auto-scaling`, import `ApplicationAutoScaling`, `ApplicationAutoScalingClient` and the commands from
`@grucloud/aws-client-application-auto-scaling/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-application-auto-scaling @grucloud/credential-providers
```
