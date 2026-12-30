import { SNSClient, ListTopicsCommand } from "@aws-sdk/client-sns";

export const listTopics = (config) =>
  new SNSClient(config).send(new ListTopicsCommand({}));
