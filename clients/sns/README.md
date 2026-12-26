# @grucloud/aws-client-sns

AWS SNS client for Node.js. Tested on Node.js 26.

```js
import { sns } from "@grucloud/aws-client-sns";

const client = sns({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const result = await client("ListTopics");
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

The optional command adapter is available at `@grucloud/aws-client-sns/v3`.
