# @grucloud/node-config-provider

`loadConfig` with the API of `@smithy/node-config-provider`, without its
dependencies. It reads one setting, such as the region, from the environment,
`~/.aws/config` or `~/.aws/credentials`. Requires Node.js 26 or later.

```js
import { loadConfig } from "@grucloud/node-config-provider";

const region = await loadConfig(
  {
    environmentVariableSelector: ({ AWS_REGION }) => AWS_REGION,
    configFileSelector: ({ region }) => region,
    default: "us-east-1",
  },
  { profile: "dev" },
)();
```

`loadConfig(selectors, options)` returns a function which looks for a value in the
environment, then in the files, then in the default. The value is read once,
and again when the function is called with `{ forceRefresh: true }`.

| Selector                      | Description                                 |
| ----------------------------- | ------------------------------------------- |
| `environmentVariableSelector` | Receives `process.env`                      |
| `configFileSelector`          | Receives the profile, then all the sections |
| `default`                     | A value, or a function which returns it     |

The options are `profile`, `filepath`, `configFilepath` and `preferredFile`,
`config` by default: when both files have the same setting, that file wins.
Without any value, the result is `undefined`.

## Get the whole profile

Return the profile itself from `configFileSelector`:

```js
const { region, output } = await loadConfig(
  { configFileSelector: (profile) => profile },
  { profile: "dev" },
)();
```

It has the settings of both files, secret keys included: do not log it. The
variables of the environment, such as `AWS_REGION`, are not read. A profile which
does not exist is an empty object.

## Save a profile

```js
import { saveProfile } from "@grucloud/node-config-provider/saveProfile.js";

await saveProfile({ region: "eu-west-1" }, { profile: "dev" });
```

Like `aws configure set`, for several settings: `aws_access_key_id`,
`aws_secret_access_key` and `aws_session_token` go to the credentials file, the others to
the config file. The other lines stay as they are, comments included. A new file is only
readable by its owner. The options are `profile`, `filepath` and `configFilepath`.

For the credentials of a profile, see
[@grucloud/credential-providers](../credential-providers/README.md).
