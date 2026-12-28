# @grucloud/credential-providers

`fromIni` and `fromNodeProviderChain` with the API of `@aws-sdk/credential-providers`, without its dependencies.
They read `~/.aws/config` and `~/.aws/credentials`. Requires Node.js 26 or later.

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

| Profile                                                                     | Supported |
| --------------------------------------------------------------------------- | --------- |
| `aws_access_key_id`, `aws_secret_access_key`, `aws_session_token`           | yes       |
| `role_arn` with `source_profile`, chains and MFA                            | yes       |
| `role_arn` with `credential_source = Environment`                           | yes       |
| `role_arn` with `web_identity_token_file`                                   | yes       |
| `credential_process`                                                        | yes       |
| `role_arn` with `credential_source` `EcsContainer` or `Ec2InstanceMetadata` | yes       |
| SSO (`sso_session`, `sso_start_url`), after `aws sso login`                 | yes       |
| `aws login` (`login_session`)                                               | no        |

A profile which is not supported is rejected with an error which says so. Use
`fromIni` of `@aws-sdk/credential-providers` for it. Errors are named
`CredentialsProviderError`, as in the AWS SDK.

An SSO profile uses the token that `aws sso login` writes in `~/.aws/sso/cache`. The
token of an `sso_session` is renewed 5 minutes before it expires, and saved in the same
file. Once it cannot be renewed, the error asks to run `aws sso login` again.
`fromIni` does not open the browser to log in.

## fromNodeProviderChain

`fromNodeProviderChain(options)` takes the options of `fromIni`, and uses the first source found:

1. `AWS_ACCESS_KEY_ID` and `AWS_SECRET_ACCESS_KEY`, unless a profile is given by `profile` or `AWS_PROFILE`
2. The profile, as `fromIni`
3. `AWS_WEB_IDENTITY_TOKEN_FILE` and `AWS_ROLE_ARN`, for a service account of EKS
4. The role of a container of ECS, or of a pod of EKS
5. The role of the EC2 instance, unless `AWS_EC2_METADATA_DISABLED` is set to another value than `false`

A profile which has settings for its credentials but fails, such as an expired SSO session, is
an error. The next sources are not tried: they could be for another account.

The roles of a container and of an instance have the settings of the AWS SDK:

| Option, variable or setting of the profile                                          | Default                                   |
| ----------------------------------------------------------------------------------- | ----------------------------------------- |
| `timeout`, in milliseconds                                                          | 1000                                      |
| `maxRetries`                                                                        | 3 for a container, 0 for an instance      |
| `AWS_EC2_METADATA_SERVICE_ENDPOINT`, `ec2_metadata_service_endpoint`                | The address of the mode                   |
| `AWS_EC2_METADATA_SERVICE_ENDPOINT_MODE`, `ec2_metadata_service_endpoint_mode`      | `IPv4`, or `IPv6`                         |
| `ec2MetadataV1Disabled`, `AWS_EC2_METADATA_V1_DISABLED`, `ec2_metadata_v1_disabled` | IMDSv1 is used when IMDSv2 gives no token |

The credentials are kept until 5 minutes before they expire. Share one `fromIni`
between clients to call STS once. Create a new one to read the files again.

When AWS refuses credentials before they expire, for example because the sessions of a role were revoked, the
`v3` clients call `invalidate({ accessKeyId })` of the provider, then try again: the source is read again. If it gives the
same key, it is not asked again for a minute.

The requests to STS and to SSO follow `useFipsEndpoint` and `useDualstackEndpoint`: from `clientConfig`, then
`AWS_USE_FIPS_ENDPOINT` and `AWS_USE_DUALSTACK_ENDPOINT`, then the profile.

## Differences with the AWS SDK

- `aws login` (`login_session`) is not supported.
- The requests of SSO are sent once. The AWS SDK sends them again after a temporary error, such as 429 or 500.
- An expired SSO session gives a `CredentialsProviderError` in both, but the message can differ: the AWS SDK also
  uses "Token is expired."
- The credentials are renewed 5 minutes before they expire, and the requests wait for them. The AWS SDK renews the ones of
  a role, of SSO, of a container or of an instance in the background, up to one hour before. When this fails, it goes on
  with the old ones until they expire, where the error is given here.
- When AWS refuses credentials and new ones cannot be loaded, the error is the one of the source. The AWS SDK may keep the
  old ones, and give `ExpiredToken`.
- A `credential_process` with an `Expiration` is run again when AWS refuses its credentials. The AWS SDK does not do it.
- `fromIni({ profile })` follows `use_fips_endpoint` and `use_dualstack_endpoint` of this profile. The AWS SDK reads the ones
  of the default profile, unless a client has the same `profile`.
- A role without `role_session_name` gets a session named `grucloud-<time>`, where the
  AWS SDK uses `aws-sdk-js-<time>`.
- When the role of a container or of an instance cannot be read, the error is always a `CredentialsProviderError`,
  without the answer or the token. The AWS SDK may give a `SyntaxError`, a `TypeError` or an `ENOENT`, with
  a part of them.
- The token of a container may end with a new line, which the AWS SDK refuses.

As in the AWS SDK:

- The `sso_region` and `sso_start_url` of an `sso_session` win over the ones of the profile, without an error when they differ.
- A renewal of the token which fails is not tried again for 30 seconds.
- The credentials of SSO have no `accountId`. The other sources give the `accountId` and `credentialScope` that they have.

As in the AWS SDK, an `Expiration` which is not a date is only refused from a container. From an instance or a
`credential_process`, it gives an invalid `Date`.

## loadConfig

`loadConfig` of [@grucloud/node-config-provider](../node-config-provider/README.md) is also exported, for the
`v3` entry point of the clients.
