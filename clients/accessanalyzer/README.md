# @grucloud/aws-client-accessanalyzer

AWS Access Analyzer client for Node.js. Tested on Node.js 26.

```js
import {
  accessanalyzer,
  ListAnalyzers,
} from "@grucloud/aws-client-accessanalyzer";

const client = accessanalyzer({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { analyzers } = await client(ListAnalyzers);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

For string action names and the full `operations` list, import from
`@grucloud/aws-client-accessanalyzer/all`. This includes the full schema.

To replace `@aws-sdk/client-accessanalyzer`, import `AccessAnalyzer`, `AccessAnalyzerClient` and the commands from
`@grucloud/aws-client-accessanalyzer/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
