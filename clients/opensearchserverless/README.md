# @grucloud/aws-client-opensearchserverless

AWS OpenSearch Serverless client for Node.js. Tested on Node.js 26.

```js
import {
  opensearchserverless,
  ListCollections,
} from "@grucloud/aws-client-opensearchserverless";

const client = opensearchserverless({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { collectionSummaries } = await client(ListCollections);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

For string action names and the full `operations` list, import from
`@grucloud/aws-client-opensearchserverless/all`. This includes the full schema.

To replace `@aws-sdk/client-opensearchserverless`, import `OpenSearchServerless`, `OpenSearchServerlessClient` and the commands from
`@grucloud/aws-client-opensearchserverless/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
