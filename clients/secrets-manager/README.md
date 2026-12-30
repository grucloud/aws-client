# @grucloud/aws-client-secrets-manager

AWS Secrets Manager client for Node.js. Tested on Node.js 26.

```js
import {
  secretsManager,
  ListSecrets,
} from "@grucloud/aws-client-secrets-manager";

const client = secretsManager({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { SecretList } = await client(ListSecrets);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

`CreateSecret`, `PutSecretValue`, `UpdateSecret` and `RotateSecret` need a `ClientRequestToken`, which makes a retry safe.
The client of `/v3` fills it, as the AWS SDK does. Here you pass it:

```js
import { randomUUID } from "node:crypto";

await client(CreateSecret, {
  Name: "database",
  SecretString: "…",
  ClientRequestToken: randomUUID(),
});
```

To replace `@aws-sdk/client-secrets-manager`, import `SecretsManager`, `SecretsManagerClient` and the commands from
`@grucloud/aws-client-secrets-manager/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-secrets-manager @grucloud/credential-providers
```
