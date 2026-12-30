# @grucloud/aws-client-kinesis-video

AWS Kinesis Video client for Node.js. Tested on Node.js 26.

```js
import { kinesisVideo, ListStreams } from "@grucloud/aws-client-kinesis-video";

const client = kinesisVideo({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { StreamInfoList } = await client(ListStreams);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-kinesis-video`, import `KinesisVideo`, `KinesisVideoClient` and the commands from
`@grucloud/aws-client-kinesis-video/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-kinesis-video @grucloud/credential-providers
```
