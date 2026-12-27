import { S3Client, ListObjectsV2Command } from "@aws-sdk/client-s3";

export const listObjects = async (config, bucket) => {
  const client = new S3Client(config);
  const { Contents } = await client.send(
    new ListObjectsV2Command({ Bucket: bucket, MaxKeys: 10 }),
  );
  return Contents;
};
