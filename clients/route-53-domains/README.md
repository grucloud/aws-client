# @grucloud/aws-client-route-53-domains

AWS Route 53 Domains client for Node.js. Tested on Node.js 26.

```js
import {
  route53Domains,
  ListDomains,
} from "@grucloud/aws-client-route-53-domains";

const client = route53Domains({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { Domains } = await client(ListDomains);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-route-53-domains`, import `Route53Domains`, `Route53DomainsClient` and the commands from
`@grucloud/aws-client-route-53-domains/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-route-53-domains @grucloud/credential-providers
```
