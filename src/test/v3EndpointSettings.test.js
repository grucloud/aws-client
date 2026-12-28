import { directory, setEnv } from "../../test/fakeAwsEnv.js";
import assert from "node:assert/strict";
import { join } from "node:path";
import { Readable } from "node:stream";
import { beforeEach, describe, test } from "node:test";
import {
  all,
  assign,
  callProp,
  first,
  flatMap,
  forEach,
  get,
  identity,
  keys,
  map,
  pick,
  pipe,
  reject,
  size,
  switchCase,
  tap,
  tryCatch,
} from "riocuru";
import { regions } from "../../test/sdk.js";
import { config, expect } from "../../test/mock.js";

// useFipsEndpoint, useDualstackEndpoint and useAccelerateEndpoint, compared with the AWS SDK

const VARIABLES = [
  "AWS_USE_FIPS_ENDPOINT",
  "AWS_USE_DUALSTACK_ENDPOINT",
  "AWS_ENDPOINT_URL",
  "AWS_PROFILE",
];

beforeEach(() =>
  pipe(
    VARIABLES,
    forEach((name) => Reflect.deleteProperty(process.env, name)),
  ),
);

const FIPS = { useFipsEndpoint: true };

const DUALSTACK = { useDualstackEndpoint: true };

const ACCELERATE = { useAccelerateEndpoint: true };

const ENDPOINT = { endpoint: "https://proxy.example.com" };

const VARIANTS = [{}, FIPS, DUALSTACK, { ...FIPS, ...DUALSTACK }];

const S3_VARIANTS = pipe(
  VARIANTS,
  flatMap((variant) => [
    variant,
    { ...variant, ...ACCELERATE },
    { ...variant, forcePathStyle: true },
    { ...variant, ...ACCELERATE, forcePathStyle: true },
  ]),
);

const SERVICES = {
  "workspaces-web": { name: "WorkSpacesWeb", action: "ListBrowserSettings" },
  "vpc-lattice": { name: "VPCLattice", action: "ListDomainVerifications" },
  synthetics: { name: "Synthetics", action: "ListGroups" },
  "storage-gateway": {
    name: "StorageGateway",
    action: "ListAutomaticTapeCreationPolicies",
  },
  "sso-admin": { name: "SSOAdmin", action: "ListApplicationProviders" },
  "ssm-incidents": { name: "SSMIncidents", action: "ListIncidentRecords" },
  signer: { name: "Signer", action: "ListSigningJobs" },
  shield: { name: "Shield", action: "ListAttacks" },
  sesv2: { name: "SESv2", action: "ListConfigurationSets" },
  securityhub: { name: "SecurityHub", action: "ListAggregatorsV2" },
  schemas: { name: "Schemas", action: "ListDiscoverers" },
  scheduler: { name: "Scheduler", action: "ListScheduleGroups" },
  sagemaker: { name: "SageMaker", action: "ListAIBenchmarkJobs" },
  "s3-control": {
    name: "S3Control",
    action: "ListAccessPoints",
    input: { AccountId: "123456789012" },
  },
  rum: { name: "RUM", action: "ListAppMonitors" },
  "route53-recovery-readiness": {
    name: "Route53RecoveryReadiness",
    action: "ListCells",
  },
  "route53-recovery-control-config": {
    name: "Route53RecoveryControlConfig",
    action: "ListClusters",
  },
  rolesanywhere: { name: "RolesAnywhere", action: "ListCrls" },
  "resource-groups": { name: "ResourceGroups", action: "ListGroupResources" },
  "resource-explorer-2": { name: "ResourceExplorer2", action: "ListIndexes" },
  redshift: { name: "Redshift", action: "ListRecommendations" },
  rbin: { name: "Rbin", action: "ListRules" },
  ram: { name: "RAM", action: "ListPermissionAssociations" },
  quicksight: { name: "QuickSight", action: "ListApprovalPolicies" },
  pipes: { name: "Pipes", action: "ListPipes" },
  osis: { name: "OSIS", action: "ListPipelineBlueprints" },
  oam: { name: "OAM", action: "ListLinks" },
  networkmanager: {
    name: "NetworkManager",
    action: "ListAttachmentNatConfigurations",
  },
  neptune: { name: "Neptune", action: "DescribeDBClusterEndpoints" },
  mwaa: { name: "MWAA", action: "ListEnvironments" },
  mediaconvert: { name: "MediaConvert", action: "ListJobTemplates" },
  location: { name: "Location", action: "ListGeofenceCollections" },
  kinesis: { name: "Kinesis", action: "ListChannels" },
  keyspaces: { name: "Keyspaces", action: "ListKeyspaces" },
  kafka: { name: "Kafka", action: "ListClusters" },
  ivschat: { name: "Ivschat", action: "ListLoggingConfigurations" },
  iot: { name: "IoT", action: "ListActiveViolations" },
  internetmonitor: { name: "InternetMonitor", action: "ListInternetEvents" },
  imagebuilder: { name: "Imagebuilder", action: "ListComponentBuildVersions" },
  identitystore: { name: "Identitystore", action: "ListIdentityStores" },
  guardduty: {
    name: "GuardDuty",
    action: "ListCustomDetectionRuleAssociations",
  },
  glacier: {
    name: "Glacier",
    action: "ListVaults",
    input: { accountId: "-" },
  },
  fis: { name: "Fis", action: "ListActions" },
  eventbridge: { name: "EventBridge", action: "ListApiDestinations" },
  "emr-serverless": { name: "EMRServerless", action: "ListApplications" },
  emr: { name: "EMR", action: "ListClusters" },
  elasticache: {
    name: "ElastiCache",
    action: "ListAllowedNodeTypeModifications",
  },
  "elastic-beanstalk": {
    name: "ElasticBeanstalk",
    action: "ListAvailableSolutionStacks",
  },
  eks: { name: "EKS", action: "ListAccessPolicies" },
  "docdb-elastic": { name: "DocDBElastic", action: "ListClusterSnapshots" },
  docdb: { name: "DocDB", action: "DescribeCertificates" },
  databrew: { name: "DataBrew", action: "ListDatasets" },
  "database-migration-service": {
    name: "DatabaseMigrationService",
    action: "DescribeAccountAttributes",
  },
  "cost-explorer": {
    name: "CostExplorer",
    action: "ListCommitmentPurchaseAnalyses",
  },
  controltower: { name: "ControlTower", action: "ListBaselines" },
  "codestar-notifications": {
    name: "CodestarNotifications",
    action: "ListEventTypes",
  },
  "codestar-connections": {
    name: "CodeStarConnections",
    action: "ListConnections",
  },
  cloudwatch: { name: "CloudWatch", action: "ListAlarmMuteRules" },
  cloudsearch: { name: "CloudSearch", action: "DescribeDomains" },
  cloudformation: { name: "CloudFormation", action: "ListExports" },
  budgets: { name: "Budgets", action: "DescribeBudgets" },
  batch: { name: "Batch", action: "ListConsumableResources" },
  "auto-scaling-plans": {
    name: "AutoScalingPlans",
    action: "DescribeScalingPlans",
  },
  "auto-scaling": { name: "AutoScaling", action: "DescribeAccountSettings" },
  "application-insights": {
    name: "ApplicationInsights",
    action: "ListApplications",
  },
  appintegrations: { name: "AppIntegrations", action: "ListApplications" },
  appconfig: { name: "AppConfig", action: "ListApplications" },
  accessanalyzer: { name: "AccessAnalyzer", action: "ListAnalyzers" },
  account: { name: "Account", action: "ListRegions" },
  acm: { name: "ACM", action: "ListCertificates" },
  athena: { name: "Athena", action: "ListWorkGroups" },
  cloudtrail: { name: "CloudTrail", action: "DescribeTrails" },
  codebuild: { name: "CodeBuild", action: "ListProjects" },
  codecommit: { name: "CodeCommit", action: "ListRepositories" },
  codedeploy: { name: "CodeDeploy", action: "ListApplications" },
  codepipeline: { name: "CodePipeline", action: "ListPipelines" },
  comprehend: { name: "Comprehend", action: "ListEndpoints" },
  firehose: { name: "Firehose", action: "ListDeliveryStreams" },
  "cloudhsm-v2": { name: "CloudHSMV2", action: "DescribeClusters" },
  "direct-connect": { name: "DirectConnect", action: "DescribeConnections" },
  "directory-service": {
    name: "DirectoryService",
    action: "DescribeDirectories",
  },
  "ssm-contacts": { name: "SSMContacts", action: "ListContacts" },
  wafv2: { name: "WAFV2", action: "ListWebACLs" },
  "acm-pca": { name: "ACMPCA", action: "ListCertificateAuthorities" },
  "application-auto-scaling": {
    name: "ApplicationAutoScaling",
    action: "DescribeScalableTargets",
  },
  "config-service": {
    name: "ConfigService",
    action: "DescribeConfigurationRecorders",
  },
  "service-catalog": { name: "ServiceCatalog", action: "ListPortfolios" },
  "service-quotas": { name: "ServiceQuotas", action: "ListServices" },
  "cognito-identity": {
    name: "CognitoIdentity",
    action: "ListIdentityPools",
  },
  "cognito-identity-provider": {
    name: "CognitoIdentityProvider",
    action: "ListUserPools",
  },
  glue: { name: "Glue", action: "GetDatabases" },
  "network-firewall": {
    name: "NetworkFirewall",
    action: "ListFirewalls",
  },
  servicediscovery: {
    name: "ServiceDiscovery",
    action: "ListNamespaces",
  },
  "device-farm": { name: "DeviceFarm", action: "ListDevices" },
  fms: { name: "FMS", action: "ListPolicies" },
  kendra: { name: "Kendra", action: "ListIndices" },
  "kinesis-analytics-v2": {
    name: "KinesisAnalyticsV2",
    action: "ListApplications",
  },
  "redshift-serverless": {
    name: "RedshiftServerless",
    action: "ListNamespaces",
  },
  "global-accelerator": {
    name: "GlobalAccelerator",
    action: "ListAccelerators",
  },
  "license-manager": {
    name: "LicenseManager",
    action: "ListDistributedGrants",
  },
  mediastore: { name: "MediaStore", action: "ListContainers" },
  opensearchserverless: {
    name: "OpenSearchServerless",
    action: "ListCollections",
  },
  "route-53-domains": { name: "Route53Domains", action: "ListDomains" },
  amplify: { name: "Amplify", action: "ListApps" },
  appflow: { name: "Appflow", action: "ListFlows" },
  backup: { name: "Backup", action: "ListBackupJobs" },
  codeartifact: { name: "Codeartifact", action: "ListDomains" },
  efs: { name: "EFS", action: "DescribeFileSystems" },
  amp: { name: "Amp", action: "ListWorkspaces" },
  appsync: { name: "AppSync", action: "ListGraphqlApis" },
  auditmanager: { name: "AuditManager", action: "ListAssessments" },
  detective: { name: "Detective", action: "ListGraphs" },
  "emr-containers": {
    name: "EMRContainers",
    action: "ListVirtualClusters",
  },
  grafana: { name: "Grafana", action: "ListWorkspaces" },
  inspector2: { name: "Inspector2", action: "ListAccountPermissions" },
  ivs: { name: "Ivs", action: "ListChannels" },
  mq: { name: "Mq", action: "ListBrokers" },
  xray: { name: "XRay", action: "GetGroups" },
  "kinesis-video": { name: "KinesisVideo", action: "ListStreams" },
  lakeformation: { name: "LakeFormation", action: "ListPermissions" },
  "lex-models-v2": { name: "LexModelsV2", action: "ListBots" },
  macie2: { name: "Macie2", action: "ListFindings" },
  mediaconnect: { name: "MediaConnect", action: "ListFlows" },
  medialive: { name: "MediaLive", action: "ListChannels" },
  mediapackage: { name: "MediaPackage", action: "ListChannels" },
  mediatailor: { name: "MediaTailor", action: "ListChannels" },
  opensearch: { name: "OpenSearch", action: "ListDomainNames" },
  resiliencehub: { name: "Resiliencehub", action: "ListApps" },
  dax: { name: "DAX", action: "DescribeClusters" },
  fsx: { name: "FSx", action: "DescribeFileSystems" },
  lightsail: { name: "Lightsail", action: "GetInstances" },
  memorydb: { name: "MemoryDB", action: "DescribeClusters" },
  route53resolver: { name: "Route53Resolver", action: "ListResolverEndpoints" },
  apprunner: { name: "AppRunner", action: "ListServices" },
  appstream: { name: "AppStream", action: "DescribeStacks" },
  datasync: { name: "DataSync", action: "ListTasks" },
  transfer: { name: "Transfer", action: "ListServers" },
  workspaces: { name: "WorkSpaces", action: "DescribeWorkspaces" },
  rekognition: { name: "Rekognition", action: "ListCollections" },
  ecr: { name: "ECR", action: "DescribeRepositories" },
  "api-gateway": { name: "APIGateway", action: "GetRestApis" },
  apigatewayv2: { name: "ApiGatewayV2", action: "GetApis" },
  cloudfront: { name: "CloudFront", action: "ListDistributions" },
  "cloudwatch-events": { name: "CloudWatchEvents", action: "ListRules" },
  "cloudwatch-logs": { name: "CloudWatchLogs", action: "DescribeLogGroups" },
  dynamodb: { name: "DynamoDB", action: "ListTables" },
  ec2: { name: "EC2", action: "DescribeVpcs" },
  ecs: { name: "ECS", action: "ListClusters" },
  "elastic-load-balancing-v2": {
    name: "ElasticLoadBalancingV2",
    action: "DescribeLoadBalancers",
  },
  iam: { name: "IAM", action: "ListUsers" },
  kms: { name: "KMS", action: "ListKeys" },
  lambda: { name: "Lambda", action: "ListFunctions" },
  organizations: { name: "Organizations", action: "ListAccounts" },
  rds: { name: "RDS", action: "DescribeDBInstances" },
  "route-53": { name: "Route53", action: "ListHostedZones" },
  s3: { name: "S3", action: "ListBuckets" },
  "secrets-manager": { name: "SecretsManager", action: "ListSecrets" },
  sfn: { name: "SFN", action: "ListStateMachines" },
  sns: { name: "SNS", action: "ListTopics" },
  sqs: { name: "SQS", action: "ListQueues" },
  ssm: { name: "SSM", action: "DescribeParameters" },
  sts: { name: "STS", action: "GetCallerIdentity" },
};

const SEARCH = {
  service: "dynamodb",
  name: "DynamoDB",
  action: "SearchVectors",
  input: {
    TableName: "table",
    IndexName: "index",
    QueryVector: [1],
    TopK: 1,
  },
};

const load = (service) =>
  Promise.all([
    import(`@grucloud/aws-client-${service}/v3`),
    import(`@aws-sdk/client-${service}`),
  ]);

const scopeOf = pipe(
  get("headers.authorization"),
  callProp("match", /Credential=\w+\/\d+\/([^/]+\/[^/]+)/),
  get(1),
);

// Our client has no / after the bucket, which is the same for S3.
const describeRequest = pipe(
  all({
    address: ({ protocol, hostname, path }) =>
      `${protocol}//${hostname}${path.replace(/^(\/[^/]+)\/$/, "$1")}`,
    scope: scopeOf,
  }),
  ({ address, scope }) => `${address} ${scope}`,
);

const session = `<CreateSessionResult><Credentials><AccessKeyId>SESSION</AccessKeyId><SecretAccessKey>s</SecretAccessKey><SessionToken>t</SessionToken><Expiration>2099-01-01T00:00:00Z</Expiration></Credentials></CreateSessionResult>`;

const sessionResponse = () => ({
  response: {
    statusCode: 200,
    headers: {},
    body: Readable.from([Buffer.from(session)]),
  },
});

const isSession = ({ query }) => "session" in Object(query);

const createHandler = ({ requests }) => ({
  handle: pipe(
    tap(
      pipe(describeRequest, (text) => {
        requests.push(text);
      }),
    ),
    switchCase(isSession, sessionResponse, () => reject(new Error("not sent"))),
  ),
});

const send = tryCatch(
  ({ library, name, action, input = {}, options, requestHandler }) =>
    new library[name + "Client"]({
      ...config,
      maxAttempts: 1,
      requestHandler,
      ...options,
    }).send(new library[action + "Command"](input)),
  pick(["name", "message"]),
);

const observe = pipe(
  assign({ requests: () => [] }),
  assign({ requestHandler: createHandler }),
  assign({ error: send }),
  pick(["requests", "error"]),
);

// Gives what our client sent, once it is the same as the AWS SDK
const compare = ({ service, ...context }) =>
  pipe(
    service,
    load,
    map((library) => observe({ ...context, library })),
    tap(([ours, theirs]) =>
      assert.deepEqual(ours, theirs, JSON.stringify(context)),
    ),
    first,
  );

const compareAll = pipe(map(compare), size);

const REGIONS = [...regions, "fips-us-west-2", "us-west-2-fips"];

const inRegions = (context) =>
  pipe(
    REGIONS,
    flatMap((region) =>
      VARIANTS.map((variant) => ({
        ...context,
        options: { ...variant, region },
      })),
    ),
  );

describe("the endpoints of the AWS SDK, in every partition", () =>
  pipe(
    SERVICES,
    keys,
    forEach((service) =>
      test(service, () =>
        pipe(
          SERVICES,
          get([service]),
          assign({ service: () => service }),
          inRegions,
          compareAll,
        ),
      ),
    ),
  ));

test("the search of DynamoDB has its own endpoint", () =>
  pipe(SEARCH, inRegions, compareAll));

const BUCKETS = ["bucket", "my.bucket", "Old_Bucket", "b--usw2-az1--x-s3"];

const S3 = { service: "s3", name: "S3" };

const S3_REQUESTS = [
  ...BUCKETS.flatMap((Bucket) => [
    { ...S3, action: "GetObject", input: { Bucket, Key: "key" } },
    { ...S3, action: "DeleteBucket", input: { Bucket } },
  ]),
  { ...S3, action: "ListBuckets" },
  { ...S3, action: "ListDirectoryBuckets" },
  { ...S3, action: "CreateBucket", input: { Bucket: "bucket" } },
];

const withS3Variants = (settings) =>
  pipe(
    S3_REQUESTS,
    flatMap((request) =>
      S3_VARIANTS.map((variant) => ({
        ...request,
        options: { region: "us-west-2", ...variant, ...settings },
      })),
    ),
  );

// Without these settings, the requests to another endpoint are compared in v3Endpoint.test.js.
const REFUSED = [
  FIPS,
  DUALSTACK,
  ACCELERATE,
  { ...FIPS, ...DUALSTACK },
  { ...FIPS, ...ACCELERATE },
  { ...DUALSTACK, ...ACCELERATE },
];

const withRefused = (settings) =>
  pipe(
    S3_REQUESTS,
    flatMap((request) =>
      REFUSED.map((variant) => ({
        ...request,
        options: { region: "us-west-2", ...variant, ...settings },
      })),
    ),
  );

describe("the requests of S3", () => {
  test("have the endpoints and the errors of the AWS SDK", () =>
    pipe({}, withS3Variants, compareAll));

  test("in China and in an isolated partition", () =>
    pipe(
      [{ region: "cn-north-1" }, { region: "us-iso-east-1" }],
      flatMap(withS3Variants),
      compareAll,
    ));

  test("refuse the settings with another endpoint", () =>
    pipe(ENDPOINT, withRefused, compareAll));

  test("are accelerated", () =>
    pipe(
      {
        ...S3,
        action: "GetObject",
        input: { Bucket: "bucket", Key: "key" },
        options: { ...ACCELERATE, region: "eu-west-1" },
      },
      compare,
      get("requests"),
      expect(["https://bucket.s3-accelerate.amazonaws.com/key eu-west-1/s3"]),
    ));
});

test("the other services refuse the settings with another endpoint", () =>
  pipe(
    ["sns", "iam", "dynamodb", "account"],
    flatMap((service) =>
      [FIPS, DUALSTACK, { ...FIPS, ...DUALSTACK }].map((variant) => ({
        service,
        ...SERVICES[service],
        options: { ...variant, ...ENDPOINT },
      })),
    ),
    compareAll,
  ));

const listTopics = (options) => ({
  service: "sns",
  ...SERVICES.sns,
  options: { region: "us-west-2", ...options },
});

const hostOf = pipe(
  listTopics,
  compare,
  get("requests.0"),
  callProp("replace", /^https:\/\/([^/]+).*/, "$1"),
);

const USUAL = "sns.us-west-2.amazonaws.com";

const BOTH = "sns-fips.us-west-2.api.aws";

const OFF = { useFipsEndpoint: false, useDualstackEndpoint: false };

const inFile = (name) => ({
  AWS_CONFIG_FILE: join(directory, "fixtures", "v3-config"),
  AWS_PROFILE: name,
});

const variables = all({
  AWS_USE_FIPS_ENDPOINT: identity,
  AWS_USE_DUALSTACK_ENDPOINT: identity,
});

const SOURCES = [
  ["a function", {}, { useFipsEndpoint: () => true, ...DUALSTACK }, BOTH],
  ["the environment", variables("true"), {}, BOTH],
  ["the code, before the environment", variables("true"), OFF, USUAL],
  ["another text in the environment", variables("yes"), {}, USUAL],
  ["the profile", inFile("endpoints"), {}, BOTH],
  [
    "the environment, before the profile",
    { ...inFile("endpoints"), ...variables("false") },
    {},
    USUAL,
  ],
];

describe("the settings come from", () =>
  pipe(
    SOURCES,
    forEach(([name, env, options, host]) =>
      test(name, () => pipe(env, setEnv, () => options, hostOf, expect(host))),
    ),
  ));

const readConfig = pipe(
  ([{ SNSClient }]) => new SNSClient({ region: "fips-us-west-2" }).config,
  all({
    region: callProp("region"),
    isFips: callProp("useFipsEndpoint"),
    isDualstack: callProp("useDualstackEndpoint"),
  }),
);

test("the configuration of a client has the settings", () =>
  pipe(
    "sns",
    load,
    readConfig,
    expect({ region: "us-west-2", isFips: true, isDualstack: false }),
  ));

// A handler that stops before the network, after the two stacks have run.
const middlewareHandler = {
  handle: ({ headers }) =>
    reject(new Error(`${headers["x-client"]}/${headers["x-command"]}`)),
};

const stamp =
  (header, field) =>
  (...[next, context]) =>
    pipe(
      tap(({ request }) => {
        request.headers[header] = context[field];
      }),
      next,
    );

const checkStacks = ({ name, action, input = {} }) =>
  pipe(
    all({
      client: (library) =>
        new library[name + "Client"]({
          ...config,
          maxAttempts: 1,
          requestHandler: middlewareHandler,
        }),
      command: (library) => new library[action + "Command"](input),
    }),
    tap(({ client }) =>
      client.middlewareStack.add(stamp("x-client", "clientName"), {
        step: "build",
      }),
    ),
    tap(({ command }) =>
      command.middlewareStack.add(stamp("x-command", "commandName"), {
        step: "build",
      }),
    ),
    ({ client, command }) =>
      assert.rejects(client.send(command), {
        message: name + "Client/" + action + "Command",
      }),
  );

describe("client and command middleware have the SDK context", () =>
  pipe(
    SERVICES,
    Object.entries,
    forEach(([service, options]) =>
      test(service, () => pipe(service, load, map(checkStacks(options)))),
    ),
  ));
