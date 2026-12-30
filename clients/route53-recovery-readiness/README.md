# @grucloud/aws-client-route53-recovery-readiness

AWS Route53 Recovery Readiness client for Node.js. Tested on Node.js 26.

```js
import {
  route53RecoveryReadiness,
  ListCells,
} from "@grucloud/aws-client-route53-recovery-readiness";

const client = route53RecoveryReadiness({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { Cells } = await client(ListCells);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-route53-recovery-readiness`, import `Route53RecoveryReadiness`, `Route53RecoveryReadinessClient` and the commands from
`@grucloud/aws-client-route53-recovery-readiness/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-route53-recovery-readiness @grucloud/credential-providers
```
