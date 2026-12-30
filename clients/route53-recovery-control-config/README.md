# @grucloud/aws-client-route53-recovery-control-config

AWS Route53 Recovery Control Config client for Node.js. Tested on Node.js 26.

```js
import {
  route53RecoveryControlConfig,
  ListClusters,
} from "@grucloud/aws-client-route53-recovery-control-config";

const client = route53RecoveryControlConfig({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { Clusters } = await client(ListClusters);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-route53-recovery-control-config`, import `Route53RecoveryControlConfig`, `Route53RecoveryControlConfigClient` and the commands from
`@grucloud/aws-client-route53-recovery-control-config/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-route53-recovery-control-config @grucloud/credential-providers
```
