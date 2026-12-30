# @grucloud/aws-client-rds-data

Run a parameterized SQL statement against an Aurora cluster with the RDS Data API
enabled. Requires Node.js 26 or later.

```js
import { rdsData, ExecuteStatement } from "@grucloud/aws-client-rds-data";

const send = rdsData({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { records } = await send(ExecuteStatement, {
  resourceArn: process.env.CLUSTER_ARN,
  secretArn: process.env.SECRET_ARN,
  database: "shop",
  sql: "SELECT name FROM products WHERE id = :id",
  parameters: [{ name: "id", value: { longValue: 42 } }],
});
```

For a transaction, pass the `transactionId` returned by `BeginTransaction` to
each statement and then to `CommitTransaction` or `RollbackTransaction`.
Import from `@grucloud/aws-client-rds-data/v3` for `RDSDataClient` and SDK-style commands.
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-rds-data @grucloud/credential-providers
```
