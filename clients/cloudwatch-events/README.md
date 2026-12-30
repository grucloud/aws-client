# @grucloud/aws-client-cloudwatch-events

Amazon CloudWatch Events client for Node.js. Tested on Node.js 26.

```js
import {
  cloudwatchEvents,
  ListRules,
} from "@grucloud/aws-client-cloudwatch-events";

const client = cloudwatchEvents({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { Rules } = await client(ListRules);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-cloudwatch-events`, import `CloudWatchEvents`, `CloudWatchEventsClient` and the commands from
`@grucloud/aws-client-cloudwatch-events/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-cloudwatch-events @grucloud/credential-providers
```
