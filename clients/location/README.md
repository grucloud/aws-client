# @grucloud/aws-client-location

AWS Location client for Node.js. Tested on Node.js 26.

```js
import {
  location,
  ListGeofenceCollections,
} from "@grucloud/aws-client-location";

const client = location({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { Entries } = await client(ListGeofenceCollections);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-location`, import `Location`, `LocationClient` and the commands from
`@grucloud/aws-client-location/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-location @grucloud/credential-providers
```
