import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { eq, get, pipe, tap } from "riocuru";
import {
  CreateCluster,
  DeleteCluster,
  DescribeClusters,
  DescribeServices,
  ecs,
} from "@grucloud/aws-client-ecs";
import { emulator } from "../../../test/emulator.js";

const send = emulator(ecs);

const clusterName = `client-${randomUUID()}`;

test("ECS creates, describes and deletes a cluster", (testContext) =>
  pipe(
    CreateCluster,
    (action) => send(action, { clusterName }),
    get("cluster.clusterArn"),
    tap((cluster) => testContext.after(() => send(DeleteCluster, { cluster }))),
    (arn) => send(DescribeClusters, { clusters: [arn] }),
    eq(get("clusters.0.clusterName"), clusterName),
    assert.ok,
  ));

const missing = { cluster: "missing", services: ["missing"] };

test("ECS gives the name of an error", () =>
  assert.rejects(send(DescribeServices, missing), {
    name: "ClusterNotFoundException",
  }));
