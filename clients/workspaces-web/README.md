# @grucloud/aws-client-workspaces-web

AWS WorkSpaces Web client for Node.js. Tested on Node.js 26.

```js
import {
  workspacesWeb,
  ListBrowserSettings,
} from "@grucloud/aws-client-workspaces-web";

const client = workspacesWeb({
  region: "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
    sessionToken: process.env.AWS_SESSION_TOKEN,
  },
});

const { browserSettings } = await client(ListBrowserSettings);
```

Pass an input object as the second argument. You can also supply an async
credentials provider. Pagination and retries are managed by the caller.

To replace `@aws-sdk/client-workspaces-web`, import `WorkSpacesWeb`, `WorkSpacesWebClient` and the commands from
`@grucloud/aws-client-workspaces-web/v3`. See [Replace the AWS SDK](https://github.com/grucloud/aws-client#replace-the-aws-sdk).
This entry point needs `@grucloud/credential-providers`:

```sh
npm install @grucloud/aws-client-workspaces-web @grucloud/credential-providers
```
