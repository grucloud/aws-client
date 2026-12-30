# @grucloud/aws-client-route53resolver

AWS Route53Resolver client for Node.js. Tested on Node.js 26.

```js
import { route53resolver, ListResolverEndpoints } from "@grucloud/aws-client-route53resolver";

const client = route53resolver({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { ResolverEndpoints } = await client(ListResolverEndpoints);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-route53resolver`, import `Route53Resolver`, `Route53ResolverClient` and the commands from
`@grucloud/aws-client-route53resolver/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-route53resolver @grucloud/credential-providers
```
