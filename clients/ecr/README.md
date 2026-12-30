# @grucloud/aws-client-ecr

AWS ECR client for Node.js. Tested on Node.js 26.

```js
import { ecr, DescribeRepositories } from "@grucloud/aws-client-ecr";

const client = ecr({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { repositories } = await client(DescribeRepositories);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-ecr`, import `ECR`, `ECRClient` and the commands from
`@grucloud/aws-client-ecr/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-ecr @grucloud/credential-providers
```
