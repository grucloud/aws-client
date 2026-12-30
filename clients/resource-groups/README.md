# @grucloud/aws-client-resource-groups

AWS Resource Groups client for Node.js. Tested on Node.js 26.

```js
import {
  resourceGroups,
  ListGroupResources,
} from "@grucloud/aws-client-resource-groups";

const client = resourceGroups({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { Resources } = await client(ListGroupResources);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-resource-groups`, import `ResourceGroups`, `ResourceGroupsClient` and the commands from
`@grucloud/aws-client-resource-groups/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-resource-groups @grucloud/credential-providers
```
