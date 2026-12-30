import { pipe, pluck } from "riocuru";

// The exports of operations.js => the model, with the shapes of the operations by name
export const toModel = ({ model, ...actions }) =>
  pipe(actions, pluck("schema"), (operations) => ({ ...model, operations }));

const sendByName =
  ({ bindings, send }) =>
  (...[action, ...args]) =>
    send(bindings[action] ?? action, ...args);

// The factory of a client => the same one, whose clients take the name of an operation.
// The tests go through the names of the model.
export const byName = (bindings) => (factory) => (config) =>
  sendByName({ bindings, send: factory(config) });
