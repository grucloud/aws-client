# @grucloud/aws-client-ecs

Amazon ECS client for Node.js. Tested on Node.js 26.

```js
import { ecs, ListClusters } from "@grucloud/aws-client-ecs";

const client = ecs({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { clusterArns } = await client(ListClusters);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-ecs`, import `ECS`, `ECSClient` and the commands from
`@grucloud/aws-client-ecs/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-ecs @grucloud/credential-providers
```
