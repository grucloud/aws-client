# @grucloud/aws-client-sts

AWS STS client for Node.js. Tested on Node.js 26.

```js
import { sts } from "@grucloud/aws-client-sts";

const client = sts({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const result = await client("GetCallerIdentity");
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

Every request is signed, so credentials are always required. The AWS SDK can
call `AssumeRoleWithWebIdentity` and `AssumeRoleWithSAML` without credentials.
This client cannot.
