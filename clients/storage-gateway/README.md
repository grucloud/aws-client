# @grucloud/aws-client-storage-gateway

AWS Storage Gateway client for Node.js. Tested on Node.js 26.

```js
import {
  storageGateway,
  ListAutomaticTapeCreationPolicies,
} from "@grucloud/aws-client-storage-gateway";

const client = storageGateway({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { AutomaticTapeCreationPolicyInfos } = await client(
  ListAutomaticTapeCreationPolicies,
);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-storage-gateway`, import `StorageGateway`, `StorageGatewayClient` and the commands from
`@grucloud/aws-client-storage-gateway/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-storage-gateway @grucloud/credential-providers
```
