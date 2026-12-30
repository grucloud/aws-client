# @grucloud/aws-client-elastic-beanstalk

AWS Elastic Beanstalk client for Node.js. Tested on Node.js 26.

```js
import {
  elasticBeanstalk,
  ListAvailableSolutionStacks,
} from "@grucloud/aws-client-elastic-beanstalk";

const client = elasticBeanstalk({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { SolutionStacks } = await client(ListAvailableSolutionStacks);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-elastic-beanstalk`, import `ElasticBeanstalk`, `ElasticBeanstalkClient` and the commands from
`@grucloud/aws-client-elastic-beanstalk/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-elastic-beanstalk @grucloud/credential-providers
```
