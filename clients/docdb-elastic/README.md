# @grucloud/aws-client-docdb-elastic

AWS DocDB Elastic client for Node.js. Tested on Node.js 26.

```js
import {
  docdbElastic,
  ListClusterSnapshots,
} from "@grucloud/aws-client-docdb-elastic";

const client = docdbElastic({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { snapshots } = await client(ListClusterSnapshots);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

For string action names and the full `operations` list, import from
`@grucloud/aws-client-docdb-elastic/all`. This includes the full schema.

To replace `@aws-sdk/client-docdb-elastic`, import `DocDBElastic`, `DocDBElasticClient` and the commands from
`@grucloud/aws-client-docdb-elastic/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
