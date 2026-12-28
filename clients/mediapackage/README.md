# @grucloud/aws-client-mediapackage

AWS MediaPackage client for Node.js. Tested on Node.js 26.

```js
import { mediapackage, ListChannels } from "@grucloud/aws-client-mediapackage";

const client = mediapackage({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { Channels } = await client(ListChannels);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

For string action names and the full `operations` list, import from
`@grucloud/aws-client-mediapackage/all`. This includes the full schema.

To replace `@aws-sdk/client-mediapackage`, import `MediaPackage`, `MediaPackageClient` and the commands from
`@grucloud/aws-client-mediapackage/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
