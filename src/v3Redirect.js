import {
  and,
  assign,
  callProp,
  eq,
  get,
  not,
  or,
  pipe,
  reject,
  switchCase,
  tryCatch,
} from "riocuru";
import { hasStream } from "./v3Transport.js";

// S3 tells which region a bucket is in, when it is not the one of the client.

const REGION = ["error", "$response", "headers", "x-amz-bucket-region"];

const hasStatus = (status) => eq(get("error.$metadata.httpStatusCode"), status);

// An answer to HeadBucket has no body, and so no code of an error.
const isElsewhere = or(
  hasStatus(301),
  and(
    hasStatus(400),
    or(
      eq(get("error.name"), "IllegalLocationConstraintException"),
      eq(get("command.operation.action"), "HeadBucket"),
    ),
  ),
);

const withRegion = ({ region, connection, ...context }) => ({
  ...context,
  connection: { ...connection, invoke: connection.inRegion(region) },
});

// A stream is already read: it cannot be sent to another region.
const canFollow = and(
  get("connection.followRegionRedirects"),
  not(hasStream),
  isElsewhere,
  pipe(get(REGION, ""), callProp("match", /^[a-z0-9-]+$/)),
);

// { run, connection, … } => run in the region of the client, then once in the one of the
// bucket. As with the AWS SDK, the next request starts again in the region of the client.
export const followRedirect = (run) =>
  tryCatch(run, (error, context) =>
    pipe(
      { ...context, error },
      switchCase(
        canFollow,
        pipe(assign({ region: get(REGION) }), withRegion, run),
        pipe(get("error"), reject),
      ),
    ),
  );
