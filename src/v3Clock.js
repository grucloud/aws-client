import {
  all,
  and,
  assign,
  get,
  gte,
  isEmpty,
  lte,
  or,
  pipe,
  switchCase,
  tap,
  unless,
  when,
} from "riocuru";

// The clock of a client, corrected with the date of the answers of AWS: AWS refuses the
// requests which are signed with a wrong time.

export const createClock = ({
  now = () => new Date(),
  isDisabled = false,
}) => ({ now, isDisabled, offset: 0 });

export const correctedDate = (clock) => () =>
  new Date(clock.now().getTime() + clock.offset);

const SLOW = 15 * 60e3;

const measure = pipe(
  assign({
    headers: get("response.headers"),
    received: ({ clock }) => clock.now().getTime(),
  }),
  ({ headers, received, sentAt }) => ({
    age: headers.get("age"),
    offset: Date.parse(headers.get("date")) - received,
    duration: received - sentAt,
  }),
);

// An answer from a cache, or which took too long, has not the time of now.
const isUseless = or(
  get("age"),
  pipe(get("offset"), Number.isNaN),
  pipe(get("duration"), lte(SLOW)),
);

const updateClock = (clock) =>
  pipe(
    measure,
    unless(isUseless, ({ offset }) => {
      clock.offset = offset;
    }),
  );

// Reads the date of each answer
export const withClock =
  ({ clock, transport }) =>
  // eslint-disable-next-line riocuru/no-multiple-params -- The API of fetch.
  (url, options) =>
    pipe(
      { clock },
      assign({ sentAt: () => clock.now().getTime() }),
      assign({ response: () => transport(url, options) }),
      unless(() => clock.isDisabled, tap(updateClock(clock))),
      get("response"),
    );

// The AWS SDK accepts 4 minutes, and AWS 5.
const TOLERANCE = 4 * 60e3;

// The request was signed with a wrong time: it may succeed with the corrected one.
export const markSkew = ({ clock, offset }) =>
  when(
    and(
      get("$metadata.httpStatusCode"),
      gte(() => Math.abs(clock.offset - offset), TOLERANCE),
    ),
    tap((error) => {
      error.$metadata = { ...error.$metadata, clockSkewCorrected: true };
    }),
  );
