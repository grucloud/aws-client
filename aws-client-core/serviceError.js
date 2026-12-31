import { isEmpty, pipe, reject, tap, when } from "riocuru";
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
    when(isEmpty, `HTTP ${metadata.httpStatusCode}`),
    (message) =>
      Object.assign(new Error(message, { cause }), {
        ...details,
        name,
        $metadata: metadata,
        ...(code && { Code: code }),
      }),
    reject,
  );

const UNREADABLE = new WeakSet();

// An error which does not come from the service, although it has the status of the answer
export const isUnreadable = (error) => UNREADABLE.has(error);

const EVENT_ERRORS = new WeakSet();

const callOn = (set) => (error) => set.add(error);

// An error in a stream of events, which is in the model of the service
export const isEventError = (error) => EVENT_ERRORS.has(error);

export const eventError = ({ name, fields }) =>
  pipe(
    fields,
    ({ message, Message, ...others }) =>
      Object.assign(new Error(message ?? Message ?? "Unknown"), others, {
        name,
      }),
    tap(callOn(EVENT_ERRORS)),
    reject,
  );

const HINT =
  "\n  Deserialization error: to see the raw response, inspect the hidden field {error}.$response on this object.";

// A proxy or a load balancer may answer with HTML or plain text. As in the AWS SDK, this is
// the error of the parser: a SyntaxError for JSON.
export const unreadable =
  ({ response, prefix = "" }) =>
  // eslint-disable-next-line riocuru/no-multiple-params -- The API of tryCatch.
  (error, text) =>
    pipe(
      error,
      tap(() => UNREADABLE.add(error)),
      tap(() =>
        Object.defineProperty(error, "$responseBodyText", { value: text }),
      ),
      tap(() => {
        error.message = `${prefix}${error.message}${HINT}`;
        error.$metadata = metadataOf(response);
      }),
      reject,
    );
