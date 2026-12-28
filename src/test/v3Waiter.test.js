import "../../test/fakeAwsEnv.js";
import assert from "node:assert/strict";
import { getEventListeners } from "node:events";
import { describe, test } from "node:test";
import { setTimeout as delay } from "node:timers/promises";
import {
  all,
  applyTo,
  callProp,
  filter,
  first,
  flatMap,
  forEach,
  get,
  keys,
  map,
  pick,
  pipe,
  prepend,
  reject,
  tap,
  tryCatch,
} from "riocuru";
import * as sdkAcm from "@aws-sdk/client-acm";
import * as sdkAcmPca from "@aws-sdk/client-acm-pca";
import * as sdkAmp from "@aws-sdk/client-amp";
import * as sdkEcr from "@aws-sdk/client-ecr";
import * as sdkAppStream from "@aws-sdk/client-appstream";
import * as sdkTransfer from "@aws-sdk/client-transfer";
import * as sdkCodeDeploy from "@aws-sdk/client-codedeploy";
import * as sdkRekognition from "@aws-sdk/client-rekognition";
import * as sdkCloudfront from "@aws-sdk/client-cloudfront";
import * as sdkDynamodb from "@aws-sdk/client-dynamodb";
import * as sdkDirectoryService from "@aws-sdk/client-directory-service";
import * as sdkNetworkFirewall from "@aws-sdk/client-network-firewall";
import * as sdkEc2 from "@aws-sdk/client-ec2";
import * as sdkEcs from "@aws-sdk/client-ecs";
import * as sdkElb from "@aws-sdk/client-elastic-load-balancing-v2";
import * as sdkIam from "@aws-sdk/client-iam";
import * as sdkInspector2 from "@aws-sdk/client-inspector2";
import * as sdkLambda from "@aws-sdk/client-lambda";
import * as sdkLexModelsV2 from "@aws-sdk/client-lex-models-v2";
import * as sdkMacie2 from "@aws-sdk/client-macie2";
import * as sdkMediaConnect from "@aws-sdk/client-mediaconnect";
import * as sdkMediaLive from "@aws-sdk/client-medialive";
import * as sdkRds from "@aws-sdk/client-rds";
import * as sdkRoute53 from "@aws-sdk/client-route-53";
import * as sdkAppconfig from "@aws-sdk/client-appconfig";
import * as sdkAutoScaling from "@aws-sdk/client-auto-scaling";
import * as sdkCloudformation from "@aws-sdk/client-cloudformation";
import * as sdkCloudwatch from "@aws-sdk/client-cloudwatch";
import * as sdkDatabaseMigrationService from "@aws-sdk/client-database-migration-service";
import * as sdkDocdb from "@aws-sdk/client-docdb";
import * as sdkEks from "@aws-sdk/client-eks";
import * as sdkElasticBeanstalk from "@aws-sdk/client-elastic-beanstalk";
import * as sdkElasticache from "@aws-sdk/client-elasticache";
import * as sdkEmr from "@aws-sdk/client-emr";
import * as sdkGlacier from "@aws-sdk/client-glacier";
import * as sdkImagebuilder from "@aws-sdk/client-imagebuilder";
import * as sdkKinesis from "@aws-sdk/client-kinesis";
import * as sdkLocation from "@aws-sdk/client-location";
import * as sdkNeptune from "@aws-sdk/client-neptune";
import * as sdkRedshift from "@aws-sdk/client-redshift";
import * as sdkRoute53RecoveryControlConfig from "@aws-sdk/client-route53-recovery-control-config";
import * as sdkSagemaker from "@aws-sdk/client-sagemaker";
import * as sdkSchemas from "@aws-sdk/client-schemas";
import * as sdkSigner from "@aws-sdk/client-signer";
import * as sdkSsmIncidents from "@aws-sdk/client-ssm-incidents";
import * as sdkS3 from "@aws-sdk/client-s3";
import * as acm from "@grucloud/aws-client-acm/v3";
import * as acmPca from "@grucloud/aws-client-acm-pca/v3";
import * as amp from "@grucloud/aws-client-amp/v3";
import * as ecr from "@grucloud/aws-client-ecr/v3";
import * as appstream from "@grucloud/aws-client-appstream/v3";
import * as transfer from "@grucloud/aws-client-transfer/v3";
import * as codedeploy from "@grucloud/aws-client-codedeploy/v3";
import * as rekognition from "@grucloud/aws-client-rekognition/v3";
import * as cloudfront from "@grucloud/aws-client-cloudfront/v3";
import * as dynamodb from "@grucloud/aws-client-dynamodb/v3";
import * as directoryService from "@grucloud/aws-client-directory-service/v3";
import * as networkFirewall from "@grucloud/aws-client-network-firewall/v3";
import * as ssm from "@grucloud/aws-client-ssm/v3";
import * as sdkSsm from "@aws-sdk/client-ssm";
import * as ec2 from "@grucloud/aws-client-ec2/v3";
import * as ecs from "@grucloud/aws-client-ecs/v3";
import * as elb from "@grucloud/aws-client-elastic-load-balancing-v2/v3";
import * as iam from "@grucloud/aws-client-iam/v3";
import * as inspector2 from "@grucloud/aws-client-inspector2/v3";
import * as lambda from "@grucloud/aws-client-lambda/v3";
import * as lexModelsV2 from "@grucloud/aws-client-lex-models-v2/v3";
import * as macie2 from "@grucloud/aws-client-macie2/v3";
import * as mediaconnect from "@grucloud/aws-client-mediaconnect/v3";
import * as medialive from "@grucloud/aws-client-medialive/v3";
import * as route53 from "@grucloud/aws-client-route-53/v3";
import * as rds from "@grucloud/aws-client-rds/v3";
import * as appconfig from "@grucloud/aws-client-appconfig/v3";
import * as autoScaling from "@grucloud/aws-client-auto-scaling/v3";
import * as cloudformation from "@grucloud/aws-client-cloudformation/v3";
import * as cloudwatch from "@grucloud/aws-client-cloudwatch/v3";
import * as databaseMigrationService from "@grucloud/aws-client-database-migration-service/v3";
import * as docdb from "@grucloud/aws-client-docdb/v3";
import * as eks from "@grucloud/aws-client-eks/v3";
import * as elasticBeanstalk from "@grucloud/aws-client-elastic-beanstalk/v3";
import * as elasticache from "@grucloud/aws-client-elasticache/v3";
import * as emr from "@grucloud/aws-client-emr/v3";
import * as glacier from "@grucloud/aws-client-glacier/v3";
import * as imagebuilder from "@grucloud/aws-client-imagebuilder/v3";
import * as kinesis from "@grucloud/aws-client-kinesis/v3";
import * as location from "@grucloud/aws-client-location/v3";
import * as neptune from "@grucloud/aws-client-neptune/v3";
import * as redshift from "@grucloud/aws-client-redshift/v3";
import * as route53RecoveryControlConfig from "@grucloud/aws-client-route53-recovery-control-config/v3";
import * as sagemaker from "@grucloud/aws-client-sagemaker/v3";
import * as schemas from "@grucloud/aws-client-schemas/v3";
import * as signer from "@grucloud/aws-client-signer/v3";
import * as ssmIncidents from "@grucloud/aws-client-ssm-incidents/v3";
import * as s3 from "@grucloud/aws-client-s3/v3";
import { expect } from "../../test/mock.js";

const failWith =
  ({ name, status: httpStatusCode }) =>
  () =>
    reject(
      Object.assign(new Error("reason"), {
        name,
        $metadata: { httpStatusCode },
      }),
    );

const answer = (output) => () => ({
  ...output,
  $metadata: { httpStatusCode: 200 },
});

const nextAnswer = ({ answers, state }) =>
  answers.at(Math.min(state.count++, answers.length - 1));

// A client which gives the answers in order, then the last one again
const createClient = pipe(
  (answers) => ({ answers, state: { count: 0 } }),
  (context) => ({ send: () => pipe(context, nextAnswer, applyTo()) }),
);

const FAST = { minDelay: 0.001, maxDelay: 0.002, maxWaitTime: 2 };

const errorOf = tryCatch(applyTo(), pick(["name", "message"]));
const waitWith =
  ({ name, answers, options, input = {} }) =>
  (library) =>
    errorOf(() =>
      library[name](
        { client: createClient(answers), ...FAST, ...options },
        input,
      ),
    );

const isSame = ({ libraries, expected, ...context }) =>
  pipe(libraries, map(waitWith(context)), ([own, sdk]) => {
    assert.deepEqual(own, sdk);
    assert.partialDeepStrictEqual(own, expected);
  });

const S3 = [s3, sdkS3];
const EC2 = [ec2, sdkEc2];
const DYNAMODB = [dynamodb, sdkDynamodb];
const IAM = [iam, sdkIam];

const instances = (...names) =>
  answer({
    Reservations: names.map((Name) => ({ Instances: [{ State: { Name } }] })),
  });

const missing = failWith({ name: "NotFound", status: 404 });

const table = (TableStatus) => answer({ Table: { TableStatus } });

const CASES = {
  "ends with an output": {
    libraries: S3,
    name: "waitUntilBucketExists",
    answers: [missing, missing, answer()],
    expected: {
      state: "SUCCESS",
      observedResponses: { "404: reason": 2, "200: OK": 1 },
    },
  },
  "ends with an error": {
    libraries: S3,
    name: "waitForBucketNotExists",
    answers: [answer(), missing],
    expected: { state: "SUCCESS" },
  },
  "tries again after another error": {
    libraries: IAM,
    name: "waitUntilUserExists",
    answers: [failWith({ name: "AccessDenied", status: 403 }), answer()],
    expected: { state: "SUCCESS" },
  },
  "compares a field": {
    libraries: DYNAMODB,
    name: "waitUntilTableExists",
    answers: [table("CREATING"), table("ACTIVE")],
    expected: { state: "SUCCESS" },
  },
  "compares all the items": {
    libraries: EC2,
    name: "waitUntilInstanceRunning",
    answers: [
      instances(),
      instances("running", "pending"),
      instances("running", "running"),
    ],
    expected: { state: "SUCCESS" },
  },
  "compares an expression": {
    libraries: EC2,
    name: "waitUntilInstanceExists",
    answers: [answer(), instances(), instances("pending")],
    expected: { state: "SUCCESS", observedResponses: { "200: OK": 3 } },
  },
  "stops with any item": {
    libraries: EC2,
    name: "waitForInstanceRunning",
    answers: [instances("running", "terminated")],
    expected: { state: "FAILURE" },
  },
  "rejects after a failure": {
    libraries: EC2,
    name: "waitUntilInstanceRunning",
    answers: [instances("terminated")],
    expected: { name: "Error" },
  },
  "needs an answer of a client without metadata": {
    libraries: S3,
    name: "waitUntilBucketExists",
    answers: [
      () => reject(new Error("socket")),
      () => reject(new Error("")),
      answer(),
    ],
    expected: { observedResponses: { socket: 1, "200: OK": 1 } },
  },
};

describe("a waiter", () => {
  pipe(
    CASES,
    Object.entries,
    forEach(([name, context]) => test(name, () => isSame(context))),
  );

  test("checks its options", () =>
    pipe(
      [
        { maxWaitTime: 0 },
        { minDelay: 0 },
        { maxDelay: 0 },
        { maxWaitTime: 4 },
        { maxWaitTime: 60, minDelay: 9, maxDelay: 5 },
      ],
      map((options) => ({
        libraries: S3,
        name: "waitUntilBucketExists",
        answers: [answer()],
        options: { minDelay: 5, maxDelay: 120, ...options },
        expected: { name: "Error" },
      })),
      forEach(isSame),
    ));
});

const outcomeOf = pipe(waitWith, applyTo(s3));

const LATE = {
  name: "TimeoutError",
  state: "TIMEOUT",
  reason: "Waiter has timed out",
};

const slowly = pipe(() => 20, delay, missing);

test("a waiter ends in time, without a series of attempts", () =>
  pipe(
    [
      { minDelay: 0.01, maxDelay: 0.01, maxWaitTime: 0.011 },
      // The last attempt is 500 ms before the end.
      { minDelay: 0.55, maxDelay: 1, maxWaitTime: 0.56 },
    ],
    map((options) => ({
      name: "waitUntilBucketExists",
      options,
      answers: [slowly],
    })),
    map(outcomeOf),
    map(({ name, message }) => ({ name, ...JSON.parse(message) })),
    expect([
      { ...LATE, observedResponses: { "404: reason": 1 } },
      { ...LATE, observedResponses: { "404: reason": 2 } },
    ]),
  ));

const cancelSoon = pipe(
  () => new AbortController(),
  tap((controller) => {
    setImmediate(() => controller.abort());
  }),
);

const SLOW = { minDelay: 30, maxDelay: 30, maxWaitTime: 60 };

test("a waiter is cancelled at once", () =>
  pipe(
    [
      () => ({ abortSignal: AbortSignal.abort() }),
      () => ({ abortSignal: cancelSoon().signal }),
      () => ({ abortController: cancelSoon() }),
    ],
    map((create) => ({
      name: "waitUntilBucketExists",
      options: { ...SLOW, ...create() },
      answers: [missing],
    })),
    map(outcomeOf),
    forEach(({ name }) => assert.equal(name, "AbortError")),
  ));

// The client of a signal: it answers when its request is cancelled.
const createPending = ({ signals }) => ({
  send: (...[, { abortSignal }]) =>
    new Promise((...[, reject]) => {
      signals.push(abortSignal);
      abortSignal.addEventListener("abort", () => reject(abortSignal.reason));
    }),
});

test("a waiter cancels its request, and does not send another one", () =>
  pipe(
    { signals: [] },
    tap(({ signals }) =>
      assert.rejects(
        s3.waitUntilBucketExists(
          {
            ...FAST,
            client: createPending({ signals }),
            abortSignal: cancelSoon().signal,
          },
          {},
        ),
        { name: "AbortError" },
      ),
    ),
    tap(pipe(() => 20, delay)),
    ({ signals }) => signals.map(get("aborted")),
    expect([true]),
  ));

// It answers at once, and keeps the signals.
const createAnswering = ({ signals }) => ({
  send: (...[, { abortSignal }]) =>
    pipe(
      abortSignal,
      tap((signal) => {
        signals.push(signal);
      }),
      answer(),
    ),
});

test(
  "a waiter which ends does not stay in the signal of the caller",
  pipe(
    () => ({ signals: [], controller: new AbortController() }),
    tap(({ signals, controller }) =>
      s3.waitUntilBucketExists(
        {
          ...FAST,
          client: createAnswering({ signals }),
          abortSignal: controller.signal,
        },
        {},
      ),
    ),
    ({ signals: [signal], controller }) => ({
      // Node.js only keeps the signals which are not aborted.
      waiter: signal.aborted,
      caller: controller.signal.aborted,
      listeners: getEventListeners(signal, "abort").length,
    }),
    expect({ waiter: true, caller: false, listeners: 0 }),
  ),
);

// A list which has itself as its only item, and as the value of all its other fields:
// an expression of any waiter reads it to its end.
const ANYTHING = [];

const anything = new Proxy(ANYTHING, {
  get: (...[list, key]) => Reflect.get(list, key) ?? anything,
});

ANYTHING.push(anything);

const namesOf = pipe(keys, filter(callProp("startsWith", "waitFor")));

const once = { minDelay: 0.001, maxDelay: 0.001, maxWaitTime: 0.0011 };

const stateWith = ({ name, answers }) =>
  pipe(
    waitWith({ name, answers, options: once }),
    // The state only: the time decides the number of attempts.
    get("state"),
  );

const isSameState = ({ libraries, ...context }) =>
  pipe(libraries, map(stateWith(context)), ([own, sdk]) =>
    assert.equal(own, sdk, context.name),
  );

const isError = (value) => value?.prototype instanceof Error;

// A failure for every exception of the service
const toFailures = pipe(
  Object.entries,
  filter(([, value]) => isError(value)),
  map(([name]) => failWith({ name, status: 400 })),
);

const toAnswers = pipe(toFailures, prepend([() => anything, answer()]));

const toCases = (libraries) =>
  pipe(
    libraries,
    first,
    all({ names: namesOf, answers: toAnswers }),
    ({ names, answers }) =>
      names.flatMap((name) =>
        answers.map((answer) => ({ libraries, name, answers: [answer] })),
      ),
  );

test("all the waiters read the same fields and errors as the AWS SDK", () =>
  pipe(
    [
      S3,
      EC2,
      DYNAMODB,
      [directoryService, sdkDirectoryService],
      [networkFirewall, sdkNetworkFirewall],
      IAM,
      [inspector2, sdkInspector2],
      [acm, sdkAcm],
      [acmPca, sdkAcmPca],
      [amp, sdkAmp],
      [ecr, sdkEcr],
      [appstream, sdkAppStream],
      [transfer, sdkTransfer],
      [codedeploy, sdkCodeDeploy],
      [rekognition, sdkRekognition],
      [cloudfront, sdkCloudfront],
      [ecs, sdkEcs],
      [elb, sdkElb],
      [lambda, sdkLambda],
      [lexModelsV2, sdkLexModelsV2],
      [macie2, sdkMacie2],
      [mediaconnect, sdkMediaConnect],
      [medialive, sdkMediaLive],
      [rds, sdkRds],
      [route53, sdkRoute53],
      [appconfig, sdkAppconfig],
      [autoScaling, sdkAutoScaling],
      [cloudformation, sdkCloudformation],
      [cloudwatch, sdkCloudwatch],
      [databaseMigrationService, sdkDatabaseMigrationService],
      [docdb, sdkDocdb],
      [eks, sdkEks],
      [elasticBeanstalk, sdkElasticBeanstalk],
      [elasticache, sdkElasticache],
      [emr, sdkEmr],
      [glacier, sdkGlacier],
      [imagebuilder, sdkImagebuilder],
      [kinesis, sdkKinesis],
      [location, sdkLocation],
      [neptune, sdkNeptune],
      [redshift, sdkRedshift],
      [route53RecoveryControlConfig, sdkRoute53RecoveryControlConfig],
      [sagemaker, sdkSagemaker],
      [schemas, sdkSchemas],
      [signer, sdkSigner],
      [ssmIncidents, sdkSsmIncidents],
      [ssm, sdkSsm],
    ],
    flatMap(toCases),
    forEach(isSameState),
  ));
