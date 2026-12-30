# @grucloud/aws-client-cloudwatch-logs

Amazon CloudWatch Logs client for Node.js. Tested on Node.js 26.

```js
import {
  cloudwatchLogs,
  DescribeLogGroups,
} from "@grucloud/aws-client-cloudwatch-logs";

const client = cloudwatchLogs({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { logGroups } = await client(DescribeLogGroups);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-cloudwatch-logs`, import `CloudWatchLogs`, `CloudWatchLogsClient` and the commands from
`@grucloud/aws-client-cloudwatch-logs/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-cloudwatch-logs @grucloud/credential-providers
```

## Read the events as they come

`StartLiveTail` and `GetLogObject` give their answer in several parts. The stream is read once, and the connection is closed
when the loop stops before the end.

```js
import { StartLiveTail } from "@grucloud/aws-client-cloudwatch-logs";

const { responseStream } = await client(StartLiveTail, {
  logGroupIdentifiers: [logGroupArn],
});
for await (const { sessionUpdate } of responseStream) {
  for (const { message } of sessionUpdate?.sessionResults ?? []) {
    console.log(message);
  }
}
```

As with the AWS SDK:

- These requests go to another host, `stream-logs.us-east-1.amazonaws.com`. The prefix is also added to an `endpoint`, unless
  `disableHostPrefix` is `true`.
- After three hours, the loop throws a `SessionTimeoutException`. With the `v3` entry point, it is an instance of this class.

## Differences with the AWS SDK

- When the first part of a stream is an exception, it has the `$metadata` of the answer. The AWS SDK has none.
