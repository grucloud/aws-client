# @grucloud/aws-client-appstream

AWS AppStream client for Node.js. Tested on Node.js 26.

```js
import { appstream, DescribeStacks } from "@grucloud/aws-client-appstream";

const client = appstream({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { Stacks } = await client(DescribeStacks);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

For string action names and the full `operations` list, import from
`@grucloud/aws-client-appstream/all`. This includes the full schema.

To replace `@aws-sdk/client-appstream`, import `AppStream`, `AppStreamClient` and the commands from
`@grucloud/aws-client-appstream/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
