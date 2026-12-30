# @grucloud/aws-client-internetmonitor

AWS InternetMonitor client for Node.js. Tested on Node.js 26.

```js
import {
  internetmonitor,
  ListInternetEvents,
} from "@grucloud/aws-client-internetmonitor";

const client = internetmonitor({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { InternetEvents } = await client(ListInternetEvents);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-internetmonitor`, import `InternetMonitor`, `InternetMonitorClient` and the commands from
`@grucloud/aws-client-internetmonitor/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-internetmonitor @grucloud/credential-providers
```
