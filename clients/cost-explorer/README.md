# @grucloud/aws-client-cost-explorer

AWS Cost Explorer client for Node.js. Tested on Node.js 26.

```js
import {
  costExplorer,
  ListCommitmentPurchaseAnalyses,
} from "@grucloud/aws-client-cost-explorer";

const client = costExplorer({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { AnalysisSummaryList } = await client(ListCommitmentPurchaseAnalyses);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-cost-explorer`, import `CostExplorer`, `CostExplorerClient` and the commands from
`@grucloud/aws-client-cost-explorer/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-cost-explorer @grucloud/credential-providers
```
