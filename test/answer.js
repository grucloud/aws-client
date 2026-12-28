import { Readable } from "node:stream";
import { pipe, tap } from "riocuru";

export const addTo = (list) => (value) => list.push(value);

export const send = (client) => (command) => client.send(command);

// A requestHandler which keeps the requests, and always gives the same answer
export const createHandler = ({
  requests,
  body = "",
  statusCode = 200,
  headers = {},
}) => ({
  handle: pipe(tap(addTo(requests)), () => ({
    response: {
      statusCode,
      headers,
      body: Readable.from([Buffer.from(body)]),
    },
  })),
});
