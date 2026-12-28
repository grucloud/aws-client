# @grucloud/aws-client-mq

AWS MQ client for Node.js. Tested on Node.js 26.

```js
import { mq, ListBrokers } from "@grucloud/aws-client-mq";

const client = mq({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { BrokerSummaries } = await client(ListBrokers);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

For string action names and the full `operations` list, import from
`@grucloud/aws-client-mq/all`. This includes the full schema.

To replace `@aws-sdk/client-mq`, import `Mq`, `MqClient` and the commands from
`@grucloud/aws-client-mq/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
