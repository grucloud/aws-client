# @grucloud/aws-client-elastic-load-balancing-v2

Elastic Load Balancing V2 client for Node.js. Tested on Node.js 26.

```js
import {
  elasticLoadBalancingV2,
  DescribeLoadBalancers,
} from "@grucloud/aws-client-elastic-load-balancing-v2";

const client = elasticLoadBalancingV2({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { LoadBalancers } = await client(DescribeLoadBalancers);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-elastic-load-balancing-v2`, import `ElasticLoadBalancingV2`, `ElasticLoadBalancingV2Client` and the commands from
`@grucloud/aws-client-elastic-load-balancing-v2/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-elastic-load-balancing-v2 @grucloud/credential-providers
```
