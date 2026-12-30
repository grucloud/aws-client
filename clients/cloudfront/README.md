# @grucloud/aws-client-cloudfront

Amazon CloudFront client for Node.js. Tested on Node.js 26.

```js
import { cloudfront, ListDistributions } from "@grucloud/aws-client-cloudfront";

const client = cloudfront({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { DistributionList } = await client(ListDistributions);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

```js
import { CreateInvalidation } from "@grucloud/aws-client-cloudfront";

await client(CreateInvalidation, {
  DistributionId: "E1ABCDEFGHIJKL",
  InvalidationBatch: {
    CallerReference: crypto.randomUUID(),
    Paths: { Quantity: 1, Items: ["/index.html"] },
  },
});
```

To change a distribution, `UpdateDistribution` needs the whole `DistributionConfig` and the `ETag` of
`GetDistributionConfig`, as `IfMatch`. CloudFront is global: one region of each partition signs the requests.

## Differences with the AWS SDK

- With an `endpoint`, the requests are signed for the region which serves them, `us-east-1`. The AWS SDK signs them for
  the region of the client.
- An error does not have the attribute `xmlns` of the answer.

To replace `@aws-sdk/client-cloudfront`, import `CloudFront`, `CloudFrontClient` and the commands from
`@grucloud/aws-client-cloudfront/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-cloudfront @grucloud/credential-providers
```
