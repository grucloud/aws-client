# @grucloud/aws-client-codecommit

AWS CodeCommit client for Node.js. Tested on Node.js 26.

```js
import { codecommit, ListRepositories } from "@grucloud/aws-client-codecommit";

const client = codecommit({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { repositories } = await client(ListRepositories);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-codecommit`, import `CodeCommit`, `CodeCommitClient` and the commands from
`@grucloud/aws-client-codecommit/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-codecommit @grucloud/credential-providers
```
