import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import test from "node:test";
import { eq, find, get, pipe, tap } from "riocuru";
import {
  ChangeResourceRecordSets,
  CreateHostedZone,
  DeleteHostedZone,
  GetHostedZone,
  ListResourceRecordSets,
  route53,
} from "@grucloud/aws-client-route-53";
import { emulator } from "../../../test/emulator.js";
import { expect } from "../../../test/mock.js";

const send = emulator(route53);

const CallerReference = randomUUID();

const Name = `client-${CallerReference}.com.`;

const ResourceRecordSet = {
  Name: `a.${Name}`,
  Type: "A",
  TTL: 60,
  ResourceRecords: [{ Value: "192.0.2.1" }],
};

const change = ({ HostedZoneId, Action }) =>
  send(ChangeResourceRecordSets, {
    HostedZoneId,
    ChangeBatch: { Changes: [{ Action, ResourceRecordSet }] },
  });

const deleteZone = (Id) =>
  pipe({ HostedZoneId: Id, Action: "DELETE" }, change, () =>
    send(DeleteHostedZone, { Id }),
  );

const createRecord = (HostedZoneId) =>
  pipe({ HostedZoneId, Action: "CREATE" }, change);

// The id of the answer has a prefix: /hostedzone/Z1
test("Route 53 creates a hosted zone and a record", (testContext) =>
  pipe(
    CreateHostedZone,
    (action) => send(action, { Name, CallerReference }),
    get("HostedZone.Id"),
    tap(createRecord),
    tap((Id) => testContext.after(() => deleteZone(Id))),
    (HostedZoneId) => send(ListResourceRecordSets, { HostedZoneId }),
    get("ResourceRecordSets"),
    find(eq(get("Type"), "A")),
    expect(ResourceRecordSet),
  ));

test("Route 53 gives the name of an error", () =>
  assert.rejects(send(GetHostedZone, { Id: "ZMISSING" }), {
    name: "NoSuchHostedZone",
  }));
