# @grucloud/aws-client-cognito-identity-provider

AWS Cognito Identity Provider client for Node.js. Tested on Node.js 26.

```js
import {
  cognitoIdentityProvider,
  ListUserPools,
} from "@grucloud/aws-client-cognito-identity-provider";

const client = cognitoIdentityProvider({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { UserPools } = await client(ListUserPools, { MaxResults: 10 });
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-cognito-identity-provider`, import `CognitoIdentityProvider`, `CognitoIdentityProviderClient` and the commands from
`@grucloud/aws-client-cognito-identity-provider/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-cognito-identity-provider @grucloud/credential-providers
```
