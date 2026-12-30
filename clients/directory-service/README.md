# @grucloud/aws-client-directory-service

AWS DirectoryService client for Node.js. Tested on Node.js 26.

```js
import { directoryService, DescribeDirectories } from "@grucloud/aws-client-directory-service";

const client = directoryService({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { DirectoryDescriptions } = await client(DescribeDirectories);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-directory-service`, import `DirectoryService`, `DirectoryServiceClient` and the commands from
`@grucloud/aws-client-directory-service/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-directory-service @grucloud/credential-providers
```
