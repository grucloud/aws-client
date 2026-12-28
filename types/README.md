# @grucloud/aws-client-types

The TypeScript declarations of the `v3` entry points of the AWS clients of GruCloud, and of the
`document` and `util` entry points of DynamoDB. They have the names
of the AWS SDK v3.

```sh
npm install @grucloud/aws-client-sns @grucloud/credential-providers
npm install --save-dev @grucloud/aws-client-types
```

There is nothing to import from this package, the clients refer to it:

```ts
import {
  NotFoundException,
  SNSClient,
  ListTopicsCommand,
  type Topic,
} from "@grucloud/aws-client-sns/v3";

const client = new SNSClient();
const { Topics = [] } = await client.send(new ListTopicsCommand());
const topics: Topic[] = Topics;
```

Without this package, TypeScript does not find the declarations of a client. With `skipLibCheck`, it does not
say why. A library which exports types of a client needs this package in its `dependencies`.

It has the declarations of Access Analyzer, Account, ACM, ACM PCA, AMP, Amplify, API Gateway, API Gateway V2, App Runner, AppConfig, AppFlow, AppIntegrations, Application Auto Scaling, Application Insights, AppStream, AppSync, Athena, Audit Manager, Auto Scaling, Auto Scaling Plans, Backup, Batch, Budgets, CloudFormation, CloudFront, CloudHSM V2, CloudSearch, CloudTrail, CloudWatch, CloudWatch Events, CloudWatch Logs, CodeArtifact, CodeBuild, CodeCommit, CodeDeploy, CodePipeline, CodeStar connections, codestar notifications, Cognito Identity, Cognito Identity Provider, Comprehend, Config Service, ControlTower, Cost Explorer, Database Migration Service, DataBrew, DataSync, DAX, Detective, Device Farm, Direct Connect, Directory Service, DocDB, DocDB Elastic, DynamoDB, EC2, ECR, ECS, EFS, EKS, Elastic Beanstalk, Elastic Load Balancing V2, ElastiCache, EMR, EMR Containers, EMR Serverless, EventBridge, Firehose, fis, FMS, FSx, Glacier, Global Accelerator, Glue, Grafana, GuardDuty, IAM, identitystore, imagebuilder, Inspector2, InternetMonitor, IoT, IVS, ivschat, Kafka, Kendra, Keyspaces, Kinesis, Kinesis Analytics V2, Kinesis Video, KMS, Lake Formation, Lambda, Lex Models V2, License Manager, Lightsail, Location, Macie2, MediaConnect, MediaConvert, MediaLive, MediaPackage, MediaStore, MediaTailor, MemoryDB, MQ, MWAA, Neptune, Network Firewall, NetworkManager, OAM, OpenSearch, OpenSearch Serverless, Organizations, OSIS, Pipes, QuickSight, RAM, rbin, RDS, Redshift, Redshift Serverless, Rekognition, Resilience Hub, Resource Explorer 2, Resource Groups, RolesAnywhere, Route 53, Route 53 Domains, Route 53 Resolver, Route53 Recovery Control Config, Route53 Recovery Readiness, RUM, S3, S3 Control, SageMaker, Scheduler, schemas, Secrets Manager, SecurityHub, Service Catalog, Service Discovery, Service Quotas, SESv2, Shield, signer, SNS, SQS, SSM, SSM Contacts, SSM Incidents, SSO Admin, Step Functions, Storage Gateway, STS, synthetics, Transfer Family, VPC Lattice, WAF V2, WorkSpaces, WorkSpaces Web and X-Ray. The main entry
points, such as `@grucloud/aws-client-sns`, have none.

## Differences with the AWS SDK

- [All v3 clients](../README.md#experimental-v3-middleware) declare an experimental subset of `middlewareStack`.
- There is no callback, and no `paginateListTopics` and `waitUntilBucketExists` as methods of
  `SNS` and `S3`: the clients do not have them.
- The options of a client leave out [the ones that it ignores](../GAPS.md#ignored-options).
- The `Body` that S3 answers is a `Readable`, never a `Blob`.
- The declarations have no documentation.

As in the AWS SDK:

- The constructor of an exception requires a `message` and refuses a `cause`.
- `PutObjectCommandInput` accepts a text as its `Body`, but not `PutObjectRequest`, whose `Body` is a stream. In
  `InvocationRequest`, the `Payload` is a `Uint8Array`.
