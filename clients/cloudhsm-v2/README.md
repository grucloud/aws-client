# @grucloud/aws-client-cloudhsm-v2

AWS CloudHSMV2 client for Node.js. Tested on Node.js 26.

```js
import { cloudhsmV2, DescribeClusters } from "@grucloud/aws-client-cloudhsm-v2";

const client = cloudhsmV2({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { Clusters } = await client(DescribeClusters);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

For string action names and the full `operations` list, import from
`@grucloud/aws-client-cloudhsm-v2/all`. This includes the full schema.

To replace `@aws-sdk/client-cloudhsm-v2`, import `CloudHSMV2`, `CloudHSMV2Client` and the commands from
`@grucloud/aws-client-cloudhsm-v2/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
