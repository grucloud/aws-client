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

To replace `@aws-sdk/client-dynamodb`, import `DynamoDB`, `DynamoDBClient` and the commands from
`@grucloud/aws-client-dynamodb/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-dynamodb @grucloud/credential-providers
```

## Items

The values are the ones of DynamoDB, `{ S: "text" }` or `{ N: "1" }`. A binary value, `B` or `BS`,
takes and gives bytes at any depth, also in the errors, such as `CancellationReasons` of
`TransactionCanceledException`.

## Document client

`@grucloud/aws-client-dynamodb/document` replaces `@aws-sdk/lib-dynamodb`: the items have the values
of JavaScript.

```js
import { DynamoDBClient } from "@grucloud/aws-client-dynamodb/v3";
import {
  DynamoDBDocumentClient,
  GetCommand,
  PutCommand,
} from "@grucloud/aws-client-dynamodb/document";

const client = DynamoDBDocumentClient.from(new DynamoDBClient({}), {
  marshallOptions: { removeUndefinedValues: true },
});

await client.send(
  new PutCommand({ TableName: "users", Item: { id: 1, tags: ["a", "b"] } }),
);

const { Item } = await client.send(
  new GetCommand({ TableName: "users", Key: { id: 1 } }),
);
```

It has all the commands of `@aws-sdk/lib-dynamodb`, `DynamoDBDocument`, `paginateQuery`,
`paginateScan`, `paginatedBatchGet` and `NumberValue`, for the numbers that JavaScript would round.

`@grucloud/aws-client-dynamodb/util` replaces `@aws-sdk/util-dynamodb`, with `marshall` and
`unmarshall`.

## Differences with the AWS SDK

- The requests go to `dynamodb.<region>.amazonaws.com`, or `search-dynamodb.<region>.amazonaws.com` for `SearchVectors`, also when the credentials have an `accountId` or when the table is an ARN,
  for which the AWS SDK uses an endpoint of the account.
- `marshall` gives a plain array for an instance of a class which extends `Array`, for which the AWS SDK
  gives an instance of that class. The request is the same.
- The error of a number which JavaScript would round names the `NumberValue` of
  `@grucloud/aws-client-dynamodb/document`, not the one of `@aws-sdk/lib-dynamodb`.
