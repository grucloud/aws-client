# @grucloud/aws-client-sesv2

AWS SESv2 client for Node.js. Tested on Node.js 26.

```js
import { sesv2, ListConfigurationSets } from "@grucloud/aws-client-sesv2";

const client = sesv2({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { ConfigurationSets } = await client(ListConfigurationSets);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-sesv2`, import `SESv2`, `SESv2Client` and the commands from
`@grucloud/aws-client-sesv2/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-sesv2 @grucloud/credential-providers
```
