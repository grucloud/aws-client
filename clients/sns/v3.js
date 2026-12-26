/* eslint-disable riocuru/no-class, riocuru/no-multiple-params -- AWS v3 constructors and positional APIs. */
import { sns, operations } from "./sns.js";
import { pipe, forEach, map } from "riocuru";

export class SNSClient {
  constructor(config) {
    this.invoke = sns(config);
  }

  send({ action, input }, options) {
    return this.invoke(action, input, options);
  }

  destroy() {}
}

const method = (client) => (action) =>
  (client[action[0].toLowerCase() + action.slice(1)] = (input, options) =>
    client.invoke(action, input, options));

export class SNS extends SNSClient {
  constructor(config) {
    super(config);
    pipe(operations, forEach(method(this)));
  }
}

const command = (action) => [
  action + "Command",
  class {
    constructor(input) {
      this.action = action;
      this.input = input;
    }
  },
];

export const {
  AddPermissionCommand,
  CheckIfPhoneNumberIsOptedOutCommand,
  ConfirmSubscriptionCommand,
  CreatePlatformApplicationCommand,
  CreatePlatformEndpointCommand,
  CreateSMSSandboxPhoneNumberCommand,
  CreateTopicCommand,
  DeleteEndpointCommand,
  DeletePlatformApplicationCommand,
  DeleteSMSSandboxPhoneNumberCommand,
  DeleteTopicCommand,
  GetDataProtectionPolicyCommand,
  GetEndpointAttributesCommand,
  GetPlatformApplicationAttributesCommand,
  GetSMSAttributesCommand,
  GetSMSSandboxAccountStatusCommand,
  GetSubscriptionAttributesCommand,
  GetTopicAttributesCommand,
  ListEndpointsByPlatformApplicationCommand,
  ListOriginationNumbersCommand,
  ListPhoneNumbersOptedOutCommand,
  ListPlatformApplicationsCommand,
  ListSMSSandboxPhoneNumbersCommand,
  ListSubscriptionsCommand,
  ListSubscriptionsByTopicCommand,
  ListTagsForResourceCommand,
  ListTopicsCommand,
  OptInPhoneNumberCommand,
  PublishCommand,
  PublishBatchCommand,
  PutDataProtectionPolicyCommand,
  RemovePermissionCommand,
  SetEndpointAttributesCommand,
  SetPlatformApplicationAttributesCommand,
  SetSMSAttributesCommand,
  SetSubscriptionAttributesCommand,
  SetTopicAttributesCommand,
  SubscribeCommand,
  TagResourceCommand,
  UnsubscribeCommand,
  UntagResourceCommand,
  VerifySMSSandboxPhoneNumberCommand,
} = pipe(operations, map(command), Object.fromEntries);
