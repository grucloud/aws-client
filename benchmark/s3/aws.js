import { S3Client, ListObjectsV2Command } from "@aws-sdk/client-s3";

export const listObjects = ({ bucket, ...config }) =>
  new S3Client(config).send(
    new ListObjectsV2Command({ Bucket: bucket, MaxKeys: 10 }),
  );
