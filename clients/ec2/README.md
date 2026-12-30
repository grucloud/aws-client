# @grucloud/aws-client-ec2

AWS EC2 client for Node.js. Tested on Node.js 26.

```js
import { ec2, DescribeRegions } from "@grucloud/aws-client-ec2";

const client = ec2({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const result = await client(DescribeRegions);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

## Values the AWS SDK fills in

This client only sends what it is given:

- `ClientToken` makes a request safe to send again. Pass one, such as
  `crypto.randomUUID()`, when you retry. It is required by
  `CreateNetworkInsightsPath`, `StartNetworkInsightsAnalysis`,
  `CreateNetworkInsightsAccessScope` and
  `StartNetworkInsightsAccessScopeAnalysis`.
- `PresignedUrl` is needed by `CopySnapshot` to copy an encrypted snapshot.
  The AWS SDK generates it. Here, the caller must sign and pass it.

To replace `@aws-sdk/client-ec2`, import `EC2`, `EC2Client` and the commands from
`@grucloud/aws-client-ec2/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-ec2 @grucloud/credential-providers
```
