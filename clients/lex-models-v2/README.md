# @grucloud/aws-client-lex-models-v2

AWS Lex Models V2 client for Node.js. Tested on Node.js 26.

```js
import { lexModelsV2, ListBots } from "@grucloud/aws-client-lex-models-v2";

const client = lexModelsV2({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { botSummaries } = await client(ListBots);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-lex-models-v2`, import `LexModelsV2`, `LexModelsV2Client` and the commands from
`@grucloud/aws-client-lex-models-v2/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-lex-models-v2 @grucloud/credential-providers
```
