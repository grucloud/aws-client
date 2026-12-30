# @grucloud/aws-client-firehose

AWS Firehose client for Node.js. Tested on Node.js 26.

```js
import { firehose, ListDeliveryStreams } from "@grucloud/aws-client-firehose";

const client = firehose({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { DeliveryStreamNames } = await client(ListDeliveryStreams);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-firehose`, import `Firehose`, `FirehoseClient` and the commands from
`@grucloud/aws-client-firehose/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-firehose @grucloud/credential-providers
```
