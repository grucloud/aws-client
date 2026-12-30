# Differences with the AWS SDK

This comparison covers the [supported clients](SERVICES.md) and AWS SDK for JavaScript v3.1199.0.

## Ignored options

The clients accept these options **without reporting an error**.

| Option                   | Effect                                                                                                              |
| ------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| `customUserAgent`        | Requests omit the SDK user agent.                                                                                   |
| `endpoint.headers`       | The client skips these headers.                                                                                     |
| `logger`                 | The client writes no logs.                                                                                          |
| `requestHandler` options | Except for S3, inline options such as `{ requestTimeout: 1000 }` have no effect. Pass a `NodeHttpHandler` instance. |

## Missing APIs and features

| Feature                | Availability                                                                                                                                                                      |
| ---------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Callbacks              | Use promises.                                                                                                                                                                     |
| Command builders       | `$Command` and `__Client` support `instanceof`. `$Command` lacks `classBuilder`.                                                                                                  |
| Middleware             | [All v3 clients](V3.md#middleware) support a subset of `middlewareStack`. Relative placement, tags, aliases and stack introspection are missing. A change of the URL is an error. |
| Paginators and waiters | Use standalone functions. Aggregate clients such as `SNS` and `S3` lack these methods.                                                                                            |
| Request tracking       | SSO requests and S3 `CreateSession` omit `amz-sdk-invocation-id` and `amz-sdk-request`.                                                                                           |
| Retry strategies       | `retryStrategy` rejects legacy strategies that only implement `retry` with a `TypeError`.                                                                                         |
| Schemas                | SDK schema exports such as `ListTopics$` are unavailable.                                                                                                                         |
| STS helpers            | STS lacks `decorateDefaultCredentialProvider`, `getDefaultRoleAssumer` and `getDefaultRoleAssumerWithWebIdentity`.                                                                |

## Behavior differences

| Topic                        | GruCloud clients                                                                                                                | AWS SDK                                                                                                             |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------- |
| AWS errors without a message | Use the HTTP status, such as `HTTP 403`.                                                                                        | Use `UnknownError`.                                                                                                 |
| Endpoint errors              | Return an `Error` named `EndpointError`.                                                                                        | Use a dedicated class that clients do not export.                                                                   |
| Endpoint parts               | Accept `{ protocol: "https", hostname, path: "v1" }` and separate the path from the hostname.                                   | Require `https:`. A path without a leading slash can become part of the hostname.                                   |
| Exception causes             | Preserve `cause` at runtime. Both libraries’ types reject it.                                                                   | Discard `cause`.                                                                                                    |
| Exception identity           | `instanceof` requires the same class. Compare `name` across package copies. Exceptions lack `isInstance` and `shapeId`.         | Also recognize errors with matching `name`, `$fault` and `$metadata`.                                               |
| Global regions               | Require a concrete region.                                                                                                      | Support `aws-global`, `aws-cn-global` and `aws-us-gov-global`.                                                      |
| HTTP/2 checksums             | Can send a stream with a checksum through `NodeHttp2Handler`.                                                                   | The SDK handler adds `transfer-encoding`, which HTTP/2 rejects.                                                     |
| JSON responses               | Treat HTTP 200 with a body of `null` as an empty result.                                                                        | Throw a `TypeError`.                                                                                                |
| List entries                 | Reject `null` and `undefined` with a `TypeError` before sending. Both libraries omit missing map values.                        | Omit missing list entries. This can make `DescribeInstances` with `InstanceIds: [undefined]` return every instance. |
| Request signatures           | Let `fetch` set `content-length` without signing it. Send `x-amz-content-sha256` only to S3 and Route 53.                       | Sign both headers. Both libraries exclude proxy-modifiable headers such as `cache-control`.                         |
| Retry timing                 | Compare dates in `Retry-After` with the clock adjusted for skew.                                                                | Use the local clock, so clock skew changes the delay.                                                               |
| Signing region               | With a custom endpoint, sign Account, CloudFront, IAM, Organizations and Route 53 requests for the serving region, `us-east-1`. | Sign for the configured client region.                                                                              |
| Union members                | Decode unknown members as `{}`, for example in ECS. Both libraries preserve DynamoDB values.                                    | Expose `$unknown`, as declared in the types.                                                                        |
| Waiter cancellation          | Cancel the active request. An already aborted signal prevents the first request.                                                | Allow the request to finish and possibly retry. Even an already aborted signal waits for the first response.        |
| Waiter timing                | Make the final attempt 500 ms before `maxWaitTime` expires. Skip warnings for HTTP 403.                                         | May send requests without a pause near the deadline and warn on HTTP 403.                                           |
| XML errors                   | EC2, IAM, SNS and STS retain all response fields and read `requestId` from the body when absent from headers.                   | Omit fields outside the modeled exception.                                                                          |
| XML parsing                  | Invalid XML messages start with `XML parse error`.                                                                              | Use different parser messages.                                                                                      |
| XML responses                | EC2, IAM, SNS and STS reject HTTP 200 responses containing valid XML for the wrong operation.                                   | Return an empty result.                                                                                             |

## Service and package notes

- [CloudFront](clients/cloudfront/README.md#differences-with-the-aws-sdk)
- [CloudWatch Logs](clients/cloudwatch-logs/README.md#differences-with-the-aws-sdk)
- [Credential providers](credential-providers/README.md#differences-with-the-aws-sdk)
- [DynamoDB](clients/dynamodb/README.md#differences-with-the-aws-sdk)
- [EC2](clients/ec2/README.md#values-the-aws-sdk-fills-in)
- [Node HTTP handlers](node-http-handler/README.md#differences-with-the-smithy-handlers)
- [RDS](clients/rds/README.md)
- [Route 53](clients/route-53/README.md#differences-with-the-aws-sdk)
- [S3](clients/s3/README.md#differences-with-the-aws-sdk)
- [SQS](clients/sqs/README.md#differences-with-the-aws-sdk)
- [TypeScript declarations](types/README.md#differences-with-the-aws-sdk)
