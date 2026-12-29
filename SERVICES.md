# Supported services (164)

The counts describe model coverage: every operation is compared with the AWS SDK,
without network, and only representative ones are tested on the AWS Emulator. See the READMEs of
[S3](clients/s3/README.md), [DynamoDB](clients/dynamodb/README.md) and [RDS](clients/rds/README.md) for what their clients do not support.

| Import                                               | Factory                      | Operations | Protocol  |
| ---------------------------------------------------- | ---------------------------- | ---------: | --------- |
| @grucloud/aws-client-accessanalyzer                  | accessanalyzer               |         39 | REST-JSON |
| @grucloud/aws-client-account                         | account                      |         21 | REST-JSON |
| @grucloud/aws-client-acm                             | acm                          |         55 | AWS JSON  |
| @grucloud/aws-client-acm-pca                         | acmPca                       |         29 | AWS JSON  |
| @grucloud/aws-client-amp                             | amp                          |         44 | REST-JSON |
| @grucloud/aws-client-amplify                         | amplify                      |         37 | REST-JSON |
| @grucloud/aws-client-api-gateway                     | apiGateway                   |        124 | REST-JSON |
| @grucloud/aws-client-apigatewaymanagementapi         | apigatewaymanagementapi      |          3 | REST-JSON |
| @grucloud/aws-client-apigatewayv2                    | apigatewayv2                 |        103 | REST-JSON |
| @grucloud/aws-client-appconfig                       | appconfig                    |         56 | REST-JSON |
| @grucloud/aws-client-appflow                         | appflow                      |         25 | REST-JSON |
| @grucloud/aws-client-appintegrations                 | appintegrations              |         23 | REST-JSON |
| @grucloud/aws-client-application-auto-scaling        | applicationAutoScaling       |         14 | AWS JSON  |
| @grucloud/aws-client-application-insights            | applicationInsights          |         33 | AWS JSON  |
| @grucloud/aws-client-apprunner                       | apprunner                    |         37 | AWS JSON  |
| @grucloud/aws-client-appstream                       | appstream                    |         90 | AWS JSON  |
| @grucloud/aws-client-appsync                         | appsync                      |         74 | REST-JSON |
| @grucloud/aws-client-athena                          | athena                       |         76 | REST-JSON |
| @grucloud/aws-client-auditmanager                    | auditmanager                 |         62 | REST-JSON |
| @grucloud/aws-client-auto-scaling                    | autoScaling                  |         68 | AWS Query |
| @grucloud/aws-client-auto-scaling-plans              | autoScalingPlans             |          6 | AWS JSON  |
| @grucloud/aws-client-backup                          | backup                       |        116 | REST-JSON |
| @grucloud/aws-client-batch                           | batch                        |         48 | REST-JSON |
| @grucloud/aws-client-budgets                         | budgets                      |         28 | AWS JSON  |
| @grucloud/aws-client-cloudformation                  | cloudformation               |         95 | AWS Query |
| @grucloud/aws-client-cloudfront                      | cloudfront                   |        167 | REST-XML  |
| @grucloud/aws-client-cloudhsm-v2                     | cloudhsmV2                   |         18 | AWS JSON  |
| @grucloud/aws-client-cloudsearch                     | cloudsearch                  |         26 | AWS Query |
| @grucloud/aws-client-cloudtrail                      | cloudtrail                   |         60 | AWS JSON  |
| @grucloud/aws-client-cloudwatch                      | cloudwatch                   |         59 | AWS JSON  |
| @grucloud/aws-client-cloudwatch-events               | cloudwatchEvents             |         51 | AWS JSON  |
| @grucloud/aws-client-cloudwatch-logs                 | cloudwatchLogs               |        118 | AWS JSON  |
| @grucloud/aws-client-codeartifact                    | codeartifact                 |         48 | REST-JSON |
| @grucloud/aws-client-codebuild                       | codebuild                    |         59 | AWS JSON  |
| @grucloud/aws-client-codecommit                      | codecommit                   |         80 | AWS JSON  |
| @grucloud/aws-client-codedeploy                      | codedeploy                   |         47 | AWS JSON  |
| @grucloud/aws-client-codepipeline                    | codepipeline                 |         44 | AWS JSON  |
| @grucloud/aws-client-codestar-connections            | codestarConnections          |         27 | AWS JSON  |
| @grucloud/aws-client-codestar-notifications          | codestarNotifications        |         13 | REST-JSON |
| @grucloud/aws-client-cognito-identity                | cognitoIdentity              |         23 | AWS JSON  |
| @grucloud/aws-client-cognito-identity-provider       | cognitoIdentityProvider      |        160 | AWS JSON  |
| @grucloud/aws-client-comprehend                      | comprehend                   |         85 | AWS JSON  |
| @grucloud/aws-client-config-service                  | configService                |        102 | AWS JSON  |
| @grucloud/aws-client-controltower                    | controltower                 |         28 | REST-JSON |
| @grucloud/aws-client-cost-explorer                   | costExplorer                 |         47 | AWS JSON  |
| @grucloud/aws-client-database-migration-service      | databaseMigrationService     |        119 | AWS JSON  |
| @grucloud/aws-client-databrew                        | databrew                     |         44 | REST-JSON |
| @grucloud/aws-client-datasync                        | datasync                     |         53 | AWS JSON  |
| @grucloud/aws-client-dax                             | dax                          |         21 | AWS JSON  |
| @grucloud/aws-client-detective                       | detective                    |         29 | REST-JSON |
| @grucloud/aws-client-device-farm                     | deviceFarm                   |         77 | AWS JSON  |
| @grucloud/aws-client-direct-connect                  | directConnect                |         73 | AWS JSON  |
| @grucloud/aws-client-directory-service               | directoryService             |         80 | AWS JSON  |
| @grucloud/aws-client-docdb                           | docdb                        |         56 | AWS Query |
| @grucloud/aws-client-docdb-elastic                   | docdbElastic                 |         19 | REST-JSON |
| @grucloud/aws-client-dynamodb                        | dynamodb                     |         62 | AWS JSON  |
| @grucloud/aws-client-ec2                             | ec2                          |        869 | AWS Query |
| @grucloud/aws-client-ecr                             | ecr                          |         62 | AWS JSON  |
| @grucloud/aws-client-ecs                             | ecs                          |         88 | AWS JSON  |
| @grucloud/aws-client-efs                             | efs                          |         32 | REST-JSON |
| @grucloud/aws-client-eks                             | eks                          |         70 | REST-JSON |
| @grucloud/aws-client-elastic-beanstalk               | elasticBeanstalk             |         47 | AWS Query |
| @grucloud/aws-client-elastic-load-balancing-v2       | elasticLoadBalancingV2       |         51 | AWS Query |
| @grucloud/aws-client-elasticache                     | elasticache                  |         77 | AWS Query |
| @grucloud/aws-client-emr                             | emr                          |         67 | AWS JSON  |
| @grucloud/aws-client-emr-containers                  | emrContainers                |         25 | REST-JSON |
| @grucloud/aws-client-emr-serverless                  | emrServerless                |         22 | REST-JSON |
| @grucloud/aws-client-eventbridge                     | eventbridge                  |         57 | AWS JSON  |
| @grucloud/aws-client-firehose                        | firehose                     |         12 | AWS JSON  |
| @grucloud/aws-client-fis                             | fis                          |         26 | REST-JSON |
| @grucloud/aws-client-fms                             | fms                          |         42 | AWS JSON  |
| @grucloud/aws-client-fsx                             | fsx                          |         68 | AWS JSON  |
| @grucloud/aws-client-glacier                         | glacier                      |         33 | REST-JSON |
| @grucloud/aws-client-global-accelerator              | globalAccelerator            |         56 | AWS JSON  |
| @grucloud/aws-client-glue                            | glue                         |        318 | AWS JSON  |
| @grucloud/aws-client-grafana                         | grafana                      |         25 | REST-JSON |
| @grucloud/aws-client-guardduty                       | guardduty                    |        103 | REST-JSON |
| @grucloud/aws-client-iam                             | iam                          |        210 | AWS Query |
| @grucloud/aws-client-identitystore                   | identitystore                |         22 | AWS JSON  |
| @grucloud/aws-client-imagebuilder                    | imagebuilder                 |         77 | REST-JSON |
| @grucloud/aws-client-inspector2                      | inspector2                   |         84 | REST-JSON |
| @grucloud/aws-client-internetmonitor                 | internetmonitor              |         16 | REST-JSON |
| @grucloud/aws-client-iot                             | iot                          |        272 | REST-JSON |
| @grucloud/aws-client-ivs                             | ivs                          |         46 | REST-JSON |
| @grucloud/aws-client-ivschat                         | ivschat                      |         17 | REST-JSON |
| @grucloud/aws-client-kafka                           | kafka                        |         73 | REST-JSON |
| @grucloud/aws-client-kendra                          | kendra                       |         66 | AWS JSON  |
| @grucloud/aws-client-keyspaces                       | keyspaces                    |         19 | AWS JSON  |
| @grucloud/aws-client-kinesis                         | kinesis                      |         57 | AWS JSON  |
| @grucloud/aws-client-kinesis-analytics-v2            | kinesisAnalyticsV2           |         41 | AWS JSON  |
| @grucloud/aws-client-kinesis-video                   | kinesisVideo                 |         32 | REST-JSON |
| @grucloud/aws-client-kms                             | kms                          |         56 | AWS JSON  |
| @grucloud/aws-client-lakeformation                   | lakeformation                |         72 | REST-JSON |
| @grucloud/aws-client-lambda                          | lambda                       |         99 | REST-JSON |
| @grucloud/aws-client-lex-models-v2                   | lexModelsV2                  |        107 | REST-JSON |
| @grucloud/aws-client-license-manager                 | licenseManager               |         62 | AWS JSON  |
| @grucloud/aws-client-lightsail                       | lightsail                    |        167 | AWS JSON  |
| @grucloud/aws-client-location                        | location                     |         64 | REST-JSON |
| @grucloud/aws-client-macie2                          | macie2                       |         81 | REST-JSON |
| @grucloud/aws-client-mediaconnect                    | mediaconnect                 |         96 | REST-JSON |
| @grucloud/aws-client-mediaconvert                    | mediaconvert                 |         34 | REST-JSON |
| @grucloud/aws-client-medialive                       | medialive                    |        123 | REST-JSON |
| @grucloud/aws-client-mediapackage                    | mediapackage                 |         19 | REST-JSON |
| @grucloud/aws-client-mediastore                      | mediastore                   |         21 | AWS JSON  |
| @grucloud/aws-client-mediatailor                     | mediatailor                  |         48 | REST-JSON |
| @grucloud/aws-client-memorydb                        | memorydb                     |         45 | AWS JSON  |
| @grucloud/aws-client-mq                              | mq                           |         25 | REST-JSON |
| @grucloud/aws-client-mwaa                            | mwaa                         |         12 | REST-JSON |
| @grucloud/aws-client-neptune                         | neptune                      |         71 | AWS Query |
| @grucloud/aws-client-network-firewall                | networkFirewall              |         72 | AWS JSON  |
| @grucloud/aws-client-networkmanager                  | networkmanager               |        132 | REST-JSON |
| @grucloud/aws-client-oam                             | oam                          |         15 | REST-JSON |
| @grucloud/aws-client-opensearch                      | opensearch                   |        111 | REST-JSON |
| @grucloud/aws-client-opensearchserverless            | opensearchserverless         |         54 | AWS JSON  |
| @grucloud/aws-client-organizations                   | organizations                |         64 | AWS JSON  |
| @grucloud/aws-client-osis                            | osis                         |         22 | REST-JSON |
| @grucloud/aws-client-pipes                           | pipes                        |         10 | REST-JSON |
| @grucloud/aws-client-quicksight                      | quicksight                   |        327 | REST-JSON |
| @grucloud/aws-client-ram                             | ram                          |         36 | REST-JSON |
| @grucloud/aws-client-rbin                            | rbin                         |         10 | REST-JSON |
| @grucloud/aws-client-rds                             | rds                          |        193 | AWS Query |
| @grucloud/aws-client-rds-data                        | rdsData                      |          6 | REST-JSON |
| @grucloud/aws-client-redshift                        | redshift                     |        146 | AWS Query |
| @grucloud/aws-client-redshift-serverless             | redshiftServerless           |         70 | AWS JSON  |
| @grucloud/aws-client-rekognition                     | rekognition                  |         75 | AWS JSON  |
| @grucloud/aws-client-resiliencehub                   | resiliencehub                |         63 | REST-JSON |
| @grucloud/aws-client-resource-explorer-2             | resourceExplorer2            |         32 | REST-JSON |
| @grucloud/aws-client-resource-groups                 | resourceGroups               |         23 | REST-JSON |
| @grucloud/aws-client-rolesanywhere                   | rolesanywhere                |         30 | REST-JSON |
| @grucloud/aws-client-route-53                        | route53                      |         83 | REST-XML  |
| @grucloud/aws-client-route-53-domains                | route53Domains               |         36 | AWS JSON  |
| @grucloud/aws-client-route53-recovery-control-config | route53RecoveryControlConfig |         25 | REST-JSON |
| @grucloud/aws-client-route53-recovery-readiness      | route53RecoveryReadiness     |         32 | REST-JSON |
| @grucloud/aws-client-route53resolver                 | route53resolver              |         73 | AWS JSON  |
| @grucloud/aws-client-rum                             | rum                          |         20 | REST-JSON |
| @grucloud/aws-client-s3                              | s3                           |        114 | REST-XML  |
| @grucloud/aws-client-s3-control                      | s3Control                    |          5 | REST-XML  |
| @grucloud/aws-client-sagemaker                       | sagemaker                    |        454 | AWS JSON  |
| @grucloud/aws-client-scheduler                       | scheduler                    |         12 | REST-JSON |
| @grucloud/aws-client-schemas                         | schemas                      |         31 | REST-JSON |
| @grucloud/aws-client-secrets-manager                 | secretsManager               |         26 | AWS JSON  |
| @grucloud/aws-client-securityhub                     | securityhub                  |        139 | REST-JSON |
| @grucloud/aws-client-service-catalog                 | serviceCatalog               |         90 | AWS JSON  |
| @grucloud/aws-client-service-quotas                  | serviceQuotas                |         26 | AWS JSON  |
| @grucloud/aws-client-servicediscovery                | servicediscovery             |         30 | AWS JSON  |
| @grucloud/aws-client-sesv2                           | sesv2                        |        122 | REST-JSON |
| @grucloud/aws-client-sfn                             | sfn                          |         37 | AWS JSON  |
| @grucloud/aws-client-shield                          | shield                       |         36 | AWS JSON  |
| @grucloud/aws-client-signer                          | signer                       |         19 | REST-JSON |
| @grucloud/aws-client-sns                             | sns                          |         42 | AWS Query |
| @grucloud/aws-client-sqs                             | sqs                          |         23 | AWS JSON  |
| @grucloud/aws-client-ssm                             | ssm                          |        154 | AWS JSON  |
| @grucloud/aws-client-ssm-contacts                    | ssmContacts                  |         39 | AWS JSON  |
| @grucloud/aws-client-ssm-incidents                   | ssmIncidents                 |         31 | REST-JSON |
| @grucloud/aws-client-sso-admin                       | ssoAdmin                     |         79 | AWS JSON  |
| @grucloud/aws-client-storage-gateway                 | storageGateway               |         97 | AWS JSON  |
| @grucloud/aws-client-sts                             | sts                          |         15 | AWS Query |
| @grucloud/aws-client-synthetics                      | synthetics                   |         22 | REST-JSON |
| @grucloud/aws-client-transfer                        | transfer                     |         71 | AWS JSON  |
| @grucloud/aws-client-vpc-lattice                     | vpcLattice                   |         73 | REST-JSON |
| @grucloud/aws-client-wafv2                           | wafv2                        |         64 | AWS JSON  |
| @grucloud/aws-client-workspaces                      | workspaces                   |        128 | AWS JSON  |
| @grucloud/aws-client-workspaces-web                  | workspacesWeb                |         75 | REST-JSON |
| @grucloud/aws-client-xray                            | xray                         |         38 | REST-JSON |
