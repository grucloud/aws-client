import { ec2, DescribeInstances } from "@grucloud/aws-client-ec2";

export const listInstances = async (config) => {
  const client = ec2(config);
  const { Reservations } = await client(DescribeInstances, {
    MaxResults: 10,
  });
  return Reservations;
};
