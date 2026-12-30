# @grucloud/aws-client-apigatewaymanagementapi

Send a message to an existing API Gateway WebSocket connection on Node.js 26 or later.
Set `endpoint` to the HTTPS callback URL of the deployed API, including the stage
when required. The client appends the connection path and signs with `execute-api`.

```js
import {
  apigatewaymanagementapi,
  PostToConnection,
} from "@grucloud/aws-client-apigatewaymanagementapi";

const send = apigatewaymanagementapi({
  region: "us-east-1",
  endpoint: "https://abc123.execute-api.us-east-1.amazonaws.com/prod",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

await send(PostToConnection, {
  ConnectionId: process.env.CONNECTION_ID,
  Data: Buffer.from("Hello"),
});
```

Use `GetConnection` to inspect a connection or `DeleteConnection` to close it.
Import from `@grucloud/aws-client-apigatewaymanagementapi/v3` for
`ApiGatewayManagementApiClient` and the SDK-style commands.
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-apigatewaymanagementapi @grucloud/credential-providers
```
