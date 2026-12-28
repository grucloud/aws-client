# @grucloud/aws-client-synthetics

AWS synthetics client for Node.js. Tested on Node.js 26.

```js
import { synthetics, ListGroups } from "@grucloud/aws-client-synthetics";

const client = synthetics({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { Groups } = await client(ListGroups);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

For string action names and the full `operations` list, import from
`@grucloud/aws-client-synthetics/all`. This includes the full schema.

To replace `@aws-sdk/client-synthetics`, import `Synthetics`, `SyntheticsClient` and the commands from
`@grucloud/aws-client-synthetics/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
