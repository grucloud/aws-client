# @grucloud/aws-client-device-farm

AWS Device Farm client for Node.js. Tested on Node.js 26.

```js
import { deviceFarm, ListDevices } from "@grucloud/aws-client-device-farm";

const client = deviceFarm({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { devices } = await client(ListDevices);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-device-farm`, import `DeviceFarm`, `DeviceFarmClient` and the commands from
`@grucloud/aws-client-device-farm/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-device-farm @grucloud/credential-providers
```
