import {
  cloudwatchLogs,
  DescribeLogGroups,
} from "@grucloud/aws-client-cloudwatch-logs";

export const listLogGroups = (config) =>
  cloudwatchLogs(config)(DescribeLogGroups, { limit: 10 });
