# @grucloud/aws-client-acm

AWS Certificate Manager client for Node.js. Tested on Node.js 26.

```js
import { acm, ListCertificates } from "@grucloud/aws-client-acm";

const client = acm({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { CertificateSummaryList } = await client(ListCertificates);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

As in the AWS SDK, the operations of ACME, such as `ListAcmeEndpoints`, and the ones of the inventory, such as
`SearchInventory`, have their own endpoints: `acm-acme` and `acm-inventory`. ACME has none for FIPS.

To replace `@aws-sdk/client-acm`, import `ACM`, `ACMClient` and the commands from
`@grucloud/aws-client-acm/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-acm @grucloud/credential-providers
```
