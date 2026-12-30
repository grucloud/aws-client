# @grucloud/aws-client-controltower

AWS ControlTower client for Node.js. Tested on Node.js 26.

```js
import { controltower, ListBaselines } from "@grucloud/aws-client-controltower";

const client = controltower({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { baselines } = await client(ListBaselines);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-controltower`, import `ControlTower`, `ControlTowerClient` and the commands from
`@grucloud/aws-client-controltower/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-controltower @grucloud/credential-providers
```
