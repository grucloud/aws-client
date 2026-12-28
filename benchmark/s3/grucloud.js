import { s3, ListObjectsV2 } from "@grucloud/aws-client-s3";

export const listObjects = ({ bucket, ...config }) =>
  s3(config)(ListObjectsV2, { Bucket: bucket, MaxKeys: 10 });
