import { s3, ListObjectsV2 } from "@grucloud/aws-client-s3";

export const listObjects = async (config, bucket) => {
  const client = s3(config);
  const { Contents } = await client(ListObjectsV2, {
    Bucket: bucket,
    MaxKeys: 10,
  });
  return Contents;
};
