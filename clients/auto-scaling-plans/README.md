# @grucloud/aws-client-auto-scaling-plans

AWS Auto Scaling Plans client for Node.js. Tested on Node.js 26.

```js
import {
  autoScalingPlans,
  DescribeScalingPlans,
} from "@grucloud/aws-client-auto-scaling-plans";

const client = autoScalingPlans({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { ScalingPlans } = await client(DescribeScalingPlans);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-auto-scaling-plans`, import `AutoScalingPlans`, `AutoScalingPlansClient` and the commands from
`@grucloud/aws-client-auto-scaling-plans/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-auto-scaling-plans @grucloud/credential-providers
```
