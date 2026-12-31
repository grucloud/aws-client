import { all, filter, find, get, map, pipe } from "riocuru";

// The first one which is in the answer, as the AWS SDK does
const REQUEST_ID = [
  "x-amzn-requestid",
  "x-amzn-request-id",
  "x-amz-request-id",
];

// Only some services answer these ones: S3, or the ones behind CloudFront.
const OTHER_IDS = {
  extendedRequestId: "x-amz-id-2",
  cfId: "x-amz-cf-id",
};

const headerOf = (headers) => (name) => headers.get(name) ?? undefined;

const requestIdOf = ({ headers }) =>
  pipe(REQUEST_ID, map(headerOf(headers)), find(Boolean));

const otherIdsOf = ({ headers }) =>
  pipe(OTHER_IDS, map(headerOf(headers)), filter(Boolean));

// The $metadata of an answer, or of an error
export const metadataOf = pipe(
  all({
    httpStatusCode: get("status"),
    requestId: requestIdOf,
    otherIds: otherIdsOf,
  }),
  ({ otherIds, ...metadata }) => ({ ...metadata, ...otherIds }),
);
