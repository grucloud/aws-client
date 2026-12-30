# @grucloud/aws-client-budgets

AWS Budgets client for Node.js. Tested on Node.js 26.

```js
import { budgets, DescribeBudgets } from "@grucloud/aws-client-budgets";

const client = budgets({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { Budgets } = await client(DescribeBudgets, {
  AccountId: "123456789012",
});
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-budgets`, import `Budgets`, `BudgetsClient` and the commands from
`@grucloud/aws-client-budgets/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-budgets @grucloud/credential-providers
```
