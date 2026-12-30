import { rds, DescribeDBInstances } from "@grucloud/aws-client-rds";

export const listInstances = (config) =>
  rds(config)(DescribeDBInstances, { MaxRecords: 20 });
