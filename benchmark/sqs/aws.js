import { SQSClient, ListQueuesCommand } from "@aws-sdk/client-sqs";

export const listQueues = (config) =>
  new SQSClient(config).send(new ListQueuesCommand({ MaxResults: 10 }));
