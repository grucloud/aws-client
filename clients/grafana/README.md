# @grucloud/aws-client-grafana

AWS Grafana client for Node.js. Tested on Node.js 26.

```js
import { grafana, ListWorkspaces } from "@grucloud/aws-client-grafana";

const client = grafana({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { workspaces } = await client(ListWorkspaces);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-grafana`, import `Grafana`, `GrafanaClient` and the commands from
`@grucloud/aws-client-grafana/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-grafana @grucloud/credential-providers
```
