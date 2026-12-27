# @grucloud/credential-providers

`fromIni` with the API of `@aws-sdk/credential-providers`, without its dependencies.
It reads `~/.aws/config` and `~/.aws/credentials`. Requires Node.js 26 or later.

```js
import { fromIni } from "@grucloud/credential-providers";
import { loadConfig } from "@grucloud/node-config-provider";
import { ec2 } from "@grucloud/aws-client-ec2";

const options = { profile: "dev" };

const region = await loadConfig(
  { configFileSelector: ({ region }) => region },
  options,
)();

const credentials = fromIni(options);

const client = ec2({ region, credentials });
```

[@grucloud/node-config-provider](../node-config-provider/README.md) reads the region.
It must be a string: await the value of `loadConfig`. The clients of the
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
| SSO (`sso_session`, `sso_start_url`), after `aws sso login`       | yes       |
| `aws login` (`login_session`)                                     | no        |

A profile which is not supported is rejected with an error which says so. Use
`fromIni` of `@aws-sdk/credential-providers` for it. Errors are named
`CredentialsProviderError`, as in the AWS SDK.

An SSO profile uses the token that `aws sso login` writes in `~/.aws/sso/cache`. The
token of an `sso_session` is renewed 5 minutes before it expires, and saved in the same
file. Once it cannot be renewed, the error asks to run `aws sso login` again.
`fromIni` does not open the browser to log in.

A role without `role_session_name` gets a session named `grucloud-<time>`, where the
AWS SDK uses `aws-sdk-js-<time>`.

The credentials are kept until 5 minutes before they expire. Share one `fromIni`
between clients to call STS once. Create a new one to read the files again.
