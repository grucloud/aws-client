# The function API

See [the README](README.md#function-api) for how to install a client and call an operation.

## Input values

A field of type timestamp takes a `Date`. A binary field takes bytes or text,
not base64: the client encodes it. Invalid input is refused before any request.

## Errors

The errors have the names of the AWS SDK. `error.Code` is the code that AWS answers, which may differ:
`NoSuchEntity` for a `NoSuchEntityException` of IAM.

## Retries and pagination

Each call sends one request. Operations with a Smithy idempotency token generate a UUID
when the field is missing. An explicit token is preserved and the input stays unchanged.

For retries, prepare the request once and pass the returned function to your retry loop.
Each attempt signs a fresh request with the same token. Calling the client directly again
starts a new operation with a new token.

```js
const attempt = send.prepare(CreateSecret, { Name: "example", SecretString: value });
await retry(attempt);
```

Each operation returns one page. For the next page,
pass the token of the answer, such as `NextToken`, in the next input. The [v3 entry point](V3.md) provides retries and paginators.

## Credentials

Use a credentials object or an async provider. When the provider returns an
`expiration`, a `Date` or an ISO string, the client keeps the credentials until 5
minutes before. Otherwise, it calls the provider for each request.

## Local testing

Supply a trusted `endpoint` origin or a custom `fetch` implementation. Each request sends
credentials-related headers to that endpoint. Use HTTPS outside local tests.
