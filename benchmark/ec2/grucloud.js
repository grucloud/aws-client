import { ec2, DescribeInstances } from "@grucloud/aws-client-ec2";

export const listInstances = (config) =>
  ec2(config)(DescribeInstances, { MaxResults: 10 });
