# @grucloud/aws-client-route-53

Amazon Route 53 client for Node.js. Tested on Node.js 26.

```js
import { route53, ListHostedZones } from "@grucloud/aws-client-route-53";

const client = route53({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { HostedZones } = await client(ListHostedZones);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-route-53`, import `Route53`, `Route53Client` and the commands from
`@grucloud/aws-client-route-53/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-route-53 @grucloud/credential-providers
```

## Change a record

```js
import {
  ChangeResourceRecordSets,
  GetChange,
} from "@grucloud/aws-client-route-53";

const { ChangeInfo } = await client(ChangeResourceRecordSets, {
  HostedZoneId: "/hostedzone/Z1D633PJN98FT9",
  ChangeBatch: {
    Changes: [
      {
        Action: "UPSERT",
        ResourceRecordSet: {
          Name: "www.example.com",
          Type: "A",
          TTL: 60,
          ResourceRecords: [{ Value: "192.0.2.1" }],
        },
      },
    ],
  },
});
await client(GetChange, { Id: ChangeInfo.Id });
```

As with the AWS SDK, an id may have the prefix of the answers: `/hostedzone/`, `/change/` or `/delegationset/`. Route 53 is
global: one region of each partition signs the requests.

## Differences with the AWS SDK

- With an `endpoint`, the requests are signed for the region which serves them, `us-east-1`. The AWS SDK signs them for
  the region of the client.
- An error does not have the attribute `xmlns` of the answer, nor the lists of its field `Error`: `messages` of
  `InvalidChangeBatch` is in the error itself.
