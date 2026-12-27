import { isEmpty, pipe, reject, when } from "riocuru";

// The error of AWS: its code is the name.
export const serviceError = ({
  message,
  name = "ServiceError",
  metadata,
  cause,
}) =>
  pipe(
    message,
    when(isEmpty, "HTTP " + metadata.httpStatusCode),
    (message) =>
      Object.assign(new Error(message, { cause }), {
        name,
        $metadata: metadata,
      }),
    reject,
  );

// A proxy or a load balancer may answer with HTML, plain text or nothing.
export const unreadable =
  ({ status, format }) =>
  (cause) =>
    serviceError({
      message: `HTTP ${status}: the response is not valid ${format}`,
      metadata: { httpStatusCode: status },
      cause,
    });
