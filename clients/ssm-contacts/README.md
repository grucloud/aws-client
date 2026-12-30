# @grucloud/aws-client-ssm-contacts

AWS SSMContacts client for Node.js. Tested on Node.js 26.

```js
import { ssmContacts, ListContacts } from "@grucloud/aws-client-ssm-contacts";

const client = ssmContacts({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { Contacts } = await client(ListContacts);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-ssm-contacts`, import `SSMContacts`, `SSMContactsClient` and the commands from
`@grucloud/aws-client-ssm-contacts/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-ssm-contacts @grucloud/credential-providers
```
