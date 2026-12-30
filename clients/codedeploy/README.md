# @grucloud/aws-client-codedeploy

AWS CodeDeploy client for Node.js. Tested on Node.js 26.

```js
import { codedeploy, ListApplications } from "@grucloud/aws-client-codedeploy";

const client = codedeploy({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { applications } = await client(ListApplications);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-codedeploy`, import `CodeDeploy`, `CodeDeployClient` and the commands from
`@grucloud/aws-client-codedeploy/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-codedeploy @grucloud/credential-providers
```
