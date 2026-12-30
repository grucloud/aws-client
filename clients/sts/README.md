# @grucloud/aws-client-sts

AWS STS client for Node.js. Tested on Node.js 26.

```js
import { sts, GetCallerIdentity } from "@grucloud/aws-client-sts";

const client = sts({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const result = await client(GetCallerIdentity);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

## Credentials from a web identity or SAML

`AssumeRoleWithWebIdentity` and `AssumeRoleWithSAML` are sent without a
signature, so they need no credentials. Use them as the credentials provider of
another client, for example with the token of a Kubernetes service account:

```js
import { readFile } from "node:fs/promises";
import {
  sts,
  AssumeRoleWithWebIdentity,
  GetCallerIdentity,
} from "@grucloud/aws-client-sts";

const region = "us-east-1";

const credentials = async () => {
  const { Credentials } = await sts({ region })(AssumeRoleWithWebIdentity, {
    RoleArn: process.env.AWS_ROLE_ARN,
    RoleSessionName: "my-app",
    WebIdentityToken: await readFile(
      process.env.AWS_WEB_IDENTITY_TOKEN_FILE,
      "utf8",
    ),
  });
  return {
    accessKeyId: Credentials.AccessKeyId,
    secretAccessKey: Credentials.SecretAccessKey,
    sessionToken: Credentials.SessionToken,
    expiration: Credentials.Expiration,
  };
};

const client = sts({ region, credentials });

const result = await client(GetCallerIdentity);
```

The client keeps the credentials until 5 minutes before their `expiration`, so
it does not call STS for each request.

To replace `@aws-sdk/client-sts`, import `STS`, `STSClient` and the commands from
`@grucloud/aws-client-sts/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-sts @grucloud/credential-providers
```
