import { RDSClient, DescribeDBInstancesCommand } from "@aws-sdk/client-rds";

export const listInstances = (config) =>
  new RDSClient(config).send(
    new DescribeDBInstancesCommand({ MaxRecords: 20 }),
  );
