import { hash } from "node:crypto";
import { client } from "@grucloud/aws-client-core";
import {
  all,
  and,
  assign,
  callProp,
  eq,
  filter,
  find,
  get,
  isEmpty,
  map,
  not,
  or,
  pipe,
  pluck,
  prepend,
  reject,
  switchCase,
  tap,
  unless,
  when,
} from "riocuru";
import { model } from "./operations.js";
export * from "./operations.js";

// As in the AWS SDK, only the endpoint of the code is used in place of the one of the queue.
const isElsewhere = and(
  get("useQueueUrlAsEndpoint"),
  or(not(get("isEndpoint")), get("isEndpointConfigured")),
  pipe(get("input.QueueUrl"), URL.canParse),
);

// The queue may be in another region than the client.
const useQueueUrl = when(
  isElsewhere,
  assign({ url: ({ input }) => new URL(new URL(input.QueueUrl).origin) }),
);

const encoder = new TextEncoder();

const toBytes = (text) => encoder.encode(text);

const toHex = (bytes) => Buffer.from(bytes).toString("hex");

const digestWithClass = pipe(
  assign({ hash: ({ md5: Md5 }) => new Md5() }),
  tap(({ hash, bytes }) => hash.update(bytes)),
  ({ hash }) => hash.digest(),
  toHex,
);

// The class of the options, or the MD5 of Node.js
const digestOf = pipe(
  assign({ bytes: pipe(get("text"), (text) => text ?? "", toBytes) }),
  switchCase(get("md5"), digestWithClass, ({ bytes }) => hash("md5", bytes)),
);

const toMessage = all({
  text: get("MessageBody"),
  expected: get("sent.MD5OfMessageBody"),
  id: get("sent.MessageId"),
});

const withSent = ({ output }) =>
  assign({
    sent: ({ Id }) =>
      pipe(output, get("Successful", []), find(eq(get("Id"), Id))),
  });

// The messages of an answer, by operation: [{ text, expected, id }]
const MESSAGES = {
  SendMessage: ({ input, output }) => [
    { text: input.MessageBody, expected: output.MD5OfMessageBody },
  ],
  SendMessageBatch: (context) =>
    pipe(
      context,
      get("input.Entries"),
      map(withSent(context)),
      filter(get("sent")),
      map(toMessage),
    ),
  ReceiveMessage: pipe(
    get("output.Messages", []),
    map(
      all({
        text: get("Body"),
        expected: get("MD5OfBody"),
        id: get("MessageId"),
      }),
    ),
  ),
};

const isChanged = (md5) =>
  pipe(
    assign({ md5: () => md5 }),
    assign({ actual: digestOf }),
    not(eq(get("expected"), get("actual"))),
  );

const messageOf = switchCase(
  eq(get("action"), "SendMessage"),
  "InvalidChecksumError",
  pipe(
    get("changed"),
    pluck("id"),
    callProp("join", ", "),
    prepend("Invalid MD5 checksum on messages: "),
  ),
);

// As in the AWS SDK, a message which is not the one of its MD5 is an error.
const verify = pipe(
  assign({
    changed: ({ md5, ...context }) =>
      pipe(context, MESSAGES[context.action], filter(isChanged(md5))),
  }),
  unless(
    pipe(get("changed"), isEmpty),
    pipe(messageOf, (message) => reject(new Error(message))),
  ),
);

const isVerified = and(
  ({ action }) => action in MESSAGES,
  not(eq(get("md5"), false)),
);

const addVerify = when(isVerified, assign({ verify: () => verify }));

const adapter = () => () => pipe(useQueueUrl, addVerify);

export const sqs = client({
  service: "sqs",
  model,
  adapter,
  isGovFips: true,
});
