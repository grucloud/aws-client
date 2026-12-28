# @grucloud/aws-client-identitystore

AWS identitystore client for Node.js. Tested on Node.js 26.

```js
import {
  identitystore,
  ListIdentityStores,
} from "@grucloud/aws-client-identitystore";

const client = identitystore({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { IdentityStores } = await client(ListIdentityStores);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

For string action names and the full `operations` list, import from
`@grucloud/aws-client-identitystore/all`. This includes the full schema.

To replace `@aws-sdk/client-identitystore`, import `Identitystore`, `IdentitystoreClient` and the commands from
`@grucloud/aws-client-identitystore/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
