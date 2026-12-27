# @grucloud/aws-client-account

AWS Account Management client for Node.js. Tested on Node.js 26.

```js
import { account } from "@grucloud/aws-client-account";

const client = account({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const result = await client("GetContactInformation");
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.
