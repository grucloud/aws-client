import { EC2Client, DescribeInstancesCommand } from "@aws-sdk/client-ec2";

export const listInstances = (config) =>
  new EC2Client(config).send(new DescribeInstancesCommand({ MaxResults: 10 }));
