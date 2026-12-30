# @grucloud/aws-client-api-gateway

Amazon API Gateway client for Node.js. Tested on Node.js 26.

```js
import { apiGateway, GetRestApis } from "@grucloud/aws-client-api-gateway";

const client = apiGateway({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { items } = await client(GetRestApis);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-api-gateway`, import `APIGateway`, `APIGatewayClient` and the commands from
`@grucloud/aws-client-api-gateway/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-api-gateway @grucloud/credential-providers
```

## Export an API

`parameters` are added to the query string, and `body` gives bytes, or `null` without content. With the `v3` entry point, they also
have `transformToString`.

```js
import { GetExport } from "@grucloud/aws-client-api-gateway";

const { body } = await client(GetExport, {
  restApiId,
  stageName: "prod",
  exportType: "oas30",
  parameters: { extensions: "apigateway" },
});
const api = JSON.parse(new TextDecoder().decode(body));
```
