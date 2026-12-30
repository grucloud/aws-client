# @grucloud/aws-client-rds

Amazon RDS client for Node.js. Tested on Node.js 26.

```js
import { rds, DescribeDBInstances } from "@grucloud/aws-client-rds";

const client = rds({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { DBInstances } = await client(DescribeDBInstances);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

## Copies from another region

As the AWS SDK does, the client signs the `PreSignedUrl` of `CopyDBSnapshot`, `CopyDBClusterSnapshot`,
`CreateDBCluster`, `CreateDBInstanceReadReplica` and `StartDBInstanceAutomatedBackupsReplication`, when their source
is the ARN of another region:

```js
await client(CopyDBSnapshot, {
  SourceDBSnapshotIdentifier: "arn:aws:rds:us-east-1:123456789012:snapshot:one",
  TargetDBSnapshotIdentifier: "copy",
  KmsKeyId: "alias/aws/rds",
});
```

Differences with the AWS SDK:

- Without a `KmsKeyId`, the AWS SDK has this parameter in the URL, without a value and out of the signature. Here it is
  left out.
- With an `endpoint`, the AWS SDK keeps its port and its path in the URL. Here it is always the endpoint of AWS.

As in the AWS SDK, the URL ends with `amazonaws.com` in all the partitions: in China, pass your own `PreSignedUrl`.

To replace `@aws-sdk/client-rds`, import `RDS`, `RDSClient` and the commands from
`@grucloud/aws-client-rds/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-rds @grucloud/credential-providers
```
