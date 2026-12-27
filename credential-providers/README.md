# @grucloud/credential-providers

`fromIni` and `loadConfig` with the API of the AWS SDK, without its dependencies.
They read `~/.aws/config` and `~/.aws/credentials`. Requires Node.js 26 or later.

| Import from the AWS SDK                                     | Import from this package                                      |
| ----------------------------------------------------------- | ------------------------------------------------------------- |
| `import { fromIni } from "@aws-sdk/credential-providers"`   | `import { fromIni } from "@grucloud/credential-providers"`    |
| `import { loadConfig } from "@smithy/node-config-provider"` | `import { loadConfig } from "@grucloud/credential-providers"` |

```js
import { fromIni, loadConfig } from "@grucloud/credential-providers";
import { ec2 } from "@grucloud/aws-client-ec2";

const options = { profile: "dev" };

const client = ec2({
  region: await loadConfig(
    { configFileSelector: ({ region }) => region },
    options,
  )(),
  credentials: fromIni(options),
});
```

`region` must be a string: await the value of `loadConfig`. The clients of the
AWS SDK also accept both functions, without `await`.

## fromIni

`fromIni(options)` returns a function which returns the credentials of a profile.

| Option                                      | Description                                                                                       |
| ------------------------------------------- | ------------------------------------------------------------------------------------------------- |
| `profile`                                   | The profile. By default `AWS_PROFILE`, then `default`                                             |
| `filepath`, `configFilepath`                | The files. By default `AWS_SHARED_CREDENTIALS_FILE` and `AWS_CONFIG_FILE`, then those of `~/.aws` |
| `mfaCodeProvider`                           | Receives the MFA serial, returns the code                                                         |
| `clientConfig`                              | The configuration of the STS client, for example `region`                                         |
| `roleAssumer`, `roleAssumerWithWebIdentity` | Replace the calls to STS                                                                          |

| Profile                                                           | Supported |
| ----------------------------------------------------------------- | --------- |
| `aws_access_key_id`, `aws_secret_access_key`, `aws_session_token` | yes       |
| `role_arn` with `source_profile`, chains and MFA                  | yes       |
| `role_arn` with `credential_source = Environment`                 | yes       |
| `role_arn` with `web_identity_token_file`                         | yes       |
| `credential_process`                                              | yes       |
| `credential_source` `EcsContainer` or `Ec2InstanceMetadata`       | no        |
| SSO (`sso_session`, `sso_start_url`)                              | no        |
| `aws login` (`login_session`)                                     | no        |

A profile which is not supported is rejected with an error which says so. Use
`fromIni` of `@aws-sdk/credential-providers` for it. Errors are named
`CredentialsProviderError`, as in the AWS SDK.

A role without `role_session_name` gets a session named `grucloud-<time>`, where the
AWS SDK uses `aws-sdk-js-<time>`.

The credentials are kept until 5 minutes before they expire. Share one `fromIni`
between clients to call STS once. Create a new one to read the files again.

## loadConfig

`loadConfig(selectors, options)` returns a function which looks for a value in the
environment, then in the files, then in the default. The value is read once.

| Selector                      | Description                                 |
| ----------------------------- | ------------------------------------------- |
| `environmentVariableSelector` | Receives `process.env`                      |
| `configFileSelector`          | Receives the profile, then all the sections |
| `default`                     | A value, or a function which returns it     |

The options are `profile`, `filepath`, `configFilepath` and `preferredFile`,
`config` by default: when both files have the same setting, that file wins.
Without any value, the result is `undefined`.
