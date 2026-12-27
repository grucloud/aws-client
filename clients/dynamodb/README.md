# @grucloud/aws-client-dynamodb

Amazon DynamoDB client for Node.js. Tested on Node.js 26.

```js
import { dynamodb, ListTables } from "@grucloud/aws-client-dynamodb";

const client = dynamodb({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { TableNames } = await client(ListTables);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

For string action names and the full `operations` list, import from
`@grucloud/aws-client-dynamodb/all`. This includes the full schema.

To replace `@aws-sdk/client-dynamodb`, import `DynamoDB`, `DynamoDBClient` and the commands from
`@grucloud/aws-client-dynamodb/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).

## Items

The values are the ones of DynamoDB, `{ S: "text" }` or `{ N: "1" }`. A binary value, `B` or `BS`,
takes and gives bytes at any depth, also in the errors, such as `CancellationReasons` of
`TransactionCanceledException`.

## Differences with the AWS SDK

- The requests go to `dynamodb.<region>.amazonaws.com`, or `search-dynamodb.<region>.amazonaws.com` for `SearchVectors`, also when the credentials have an `accountId` or when the table is an ARN,
  for which the AWS SDK uses an endpoint of the account.
- `@aws-sdk/lib-dynamodb` and its `DynamoDBDocumentClient` are not replaced.
