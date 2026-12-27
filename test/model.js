import { pipe, pluck } from "riocuru";

// The exports of operations.js => the model, with the shapes of the operations by name
export const toModel = ({ model, ...actions }) =>
  pipe(actions, pluck("schema"), (operations) => ({ ...model, operations }));
