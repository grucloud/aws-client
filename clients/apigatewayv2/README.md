# @grucloud/aws-client-apigatewayv2

Amazon API Gateway V2 client for Node.js. Tested on Node.js 26.

```js
import { apigatewayv2, GetApis } from "@grucloud/aws-client-apigatewayv2";

const client = apigatewayv2({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { Items } = await client(GetApis);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-apigatewayv2`, import `ApiGatewayV2`, `ApiGatewayV2Client` and the commands from
`@grucloud/aws-client-apigatewayv2/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-apigatewayv2 @grucloud/credential-providers
```
