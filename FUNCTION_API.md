# The function API

See [the README](README.md#function-api) for how to install a client and call an operation.

## Input values

A field of type timestamp takes a `Date`. A binary field takes bytes or text,
not base64: the client encodes it. Invalid input is refused before any request.

## Errors

The errors have the names of the AWS SDK. `error.Code` is the code that AWS answers, which may differ:
`NoSuchEntity` for a `NoSuchEntityException` of IAM.

## Credentials

Use a credentials object or an async provider. When the provider returns an
`expiration`, a `Date` or an ISO string, the client keeps the credentials until 5
minutes before. Otherwise, it calls the provider for each request.

## Local testing

Supply a trusted `endpoint` origin or a custom `fetch` implementation. Each request sends
credentials-related headers to that endpoint. Use HTTPS outside local tests.
