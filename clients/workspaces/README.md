# @grucloud/aws-client-workspaces

AWS WorkSpaces client for Node.js. Tested on Node.js 26.

```js
import { workspaces, DescribeWorkspaces } from "@grucloud/aws-client-workspaces";

const client = workspaces({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { Workspaces } = await client(DescribeWorkspaces);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-workspaces`, import `WorkSpaces`, `WorkSpacesClient` and the commands from
`@grucloud/aws-client-workspaces/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-workspaces @grucloud/credential-providers
```
