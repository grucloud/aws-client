import { client } from "@grucloud/aws-client-core";
import {
  createAggregate,
  createCommand,
  createService,
} from "@grucloud/aws-client-core/v3";

// The two operations of Amazon Cognito which give credentials. They are not signed.
const model = {
  version: "2014-06-30",
  protocol: "awsJson1_1",
  target: "AWSCognitoIdentityService",
  unsigned: ["GetId", "GetCredentialsForIdentity"],
};

const service = "cognito-identity";

const GetId = {
  service,
  action: "GetId",
  schema: [{ IdentityPoolId: 0, AccountId: 0, Logins: 0 }, { IdentityId: 0 }],
};

const GetCredentialsForIdentity = {
  service,
  action: "GetCredentialsForIdentity",
  schema: [
    { IdentityId: 0, Logins: 0, CustomRoleArn: 0 },
    {
      IdentityId: 0,
      Credentials: {
        AccessKeyId: 0,
        SecretKey: 0,
        SessionToken: 0,
        Expiration: 3,
      },
    },
  ],
};

export const CognitoIdentity = createAggregate(
  createService({
    serviceId: "CognitoIdentity",
    factory: client({ service, model }),
    exceptions: {
      ExternalServiceException: "client",
      InternalErrorException: "server",
      InvalidIdentityPoolConfigurationException: "client",
      InvalidParameterException: "client",
      LimitExceededException: "client",
      NotAuthorizedException: "client",
      ResourceConflictException: "client",
      ResourceNotFoundException: "client",
      TooManyRequestsException: "client",
    },
    loadDefaults: () => import("./credentialProviders.js"),
  }),
  [createCommand(GetId), createCommand(GetCredentialsForIdentity)],
);
