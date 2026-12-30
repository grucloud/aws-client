# @grucloud/aws-client-sqs

Amazon SQS client for Node.js. Tested on Node.js 26.

```js
import { sqs, ListQueues } from "@grucloud/aws-client-sqs";

const client = sqs({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { QueueUrls } = await client(ListQueues);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-sqs`, import `SQS`, `SQSClient` and the commands from
`@grucloud/aws-client-sqs/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-sqs @grucloud/credential-providers
```

## Send and receive messages

```js
import {
  DeleteMessage,
  ReceiveMessage,
  SendMessage,
} from "@grucloud/aws-client-sqs";

await client(SendMessage, { QueueUrl, MessageBody: "text" });

const { Messages = [] } = await client(ReceiveMessage, {
  QueueUrl,
  WaitTimeSeconds: 10,
});
for (const { Body, ReceiptHandle } of Messages) {
  console.log(Body);
  await client(DeleteMessage, { QueueUrl, ReceiptHandle });
}
```

As with the AWS SDK:

- A request goes to the host of its `QueueUrl`, unless `useQueueUrlAsEndpoint` is `false` or the code gives an `endpoint`.
  It is signed for the region of the client. The `QueueUrl` is used before `AWS_ENDPOINT_URL` and `AWS_ENDPOINT_URL_SQS`.
- The MD5 of the messages which are sent and received are verified: another one is an error, although the message is sent.
  `md5: false` turns this off, and `md5` may also be a class.
- The `name` of an error is the one of the model, `QueueDoesNotExist`, and its `Code` the one of the older protocol,
  `AWS.SimpleQueueService.NonExistentQueue`.

## Differences with the AWS SDK

- Nothing is logged when the `QueueUrl` has another host than the client, or when it is not a URL. The request is the same.
