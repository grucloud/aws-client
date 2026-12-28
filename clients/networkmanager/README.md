# @grucloud/aws-client-networkmanager

AWS NetworkManager client for Node.js. Tested on Node.js 26.

```js
import {
  networkmanager,
  ListAttachmentNatConfigurations,
} from "@grucloud/aws-client-networkmanager";

const client = networkmanager({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { AttachmentNatConfigurations } = await client(
  ListAttachmentNatConfigurations,
);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

For string action names and the full `operations` list, import from
`@grucloud/aws-client-networkmanager/all`. This includes the full schema.

To replace `@aws-sdk/client-networkmanager`, import `NetworkManager`, `NetworkManagerClient` and the commands from
`@grucloud/aws-client-networkmanager/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
