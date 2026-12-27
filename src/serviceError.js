import { isEmpty, pipe, reject, when } from "riocuru";
import { metadataOf } from "./metadata.js";

// The error of AWS, as the AWS SDK gives it: its name, the code of AWS in Code, and
// the other fields of the answer in details.
export const serviceError = ({
  message,
  name = "ServiceError",
  code,
  details,
  metadata,
  cause,
}) =>
  pipe(
    message,
    when(isEmpty, "HTTP " + metadata.httpStatusCode),
    (message) =>
      Object.assign(new Error(message, { cause }), {
        ...details,
        name,
        $metadata: metadata,
        ...(code && { Code: code }),
      }),
    reject,
  );

// A proxy or a load balancer may answer with HTML, plain text or nothing.
export const unreadable =
  ({ response, format }) =>
  (cause) =>
    serviceError({
      message: `HTTP ${response.status}: the response is not valid ${format}`,
      metadata: metadataOf(response),
      cause,
    });
