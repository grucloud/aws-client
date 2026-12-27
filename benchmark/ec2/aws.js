import { EC2Client, DescribeInstancesCommand } from "@aws-sdk/client-ec2";

export const listInstances = async (config) => {
  const client = new EC2Client(config);
  const { Reservations } = await client.send(
    new DescribeInstancesCommand({ MaxResults: 10 }),
  );
  return Reservations;
};
