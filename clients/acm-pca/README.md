# @grucloud/aws-client-acm-pca

AWS ACMPCA client for Node.js. Tested on Node.js 26.

```js
import { acmPca, ListCertificateAuthorities } from "@grucloud/aws-client-acm-pca";

const client = acmPca({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { CertificateAuthorities } = await client(ListCertificateAuthorities);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-acm-pca`, import `ACMPCA`, `ACMPCAClient` and the commands from
`@grucloud/aws-client-acm-pca/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-acm-pca @grucloud/credential-providers
```
