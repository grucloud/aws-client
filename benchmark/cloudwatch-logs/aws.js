import {
  CloudWatchLogsClient,
  DescribeLogGroupsCommand,
} from "@aws-sdk/client-cloudwatch-logs";

export const listLogGroups = (config) =>
  new CloudWatchLogsClient(config).send(
    new DescribeLogGroupsCommand({ limit: 10 }),
  );
