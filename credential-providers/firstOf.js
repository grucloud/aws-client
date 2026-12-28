import { all, find, pipe } from "riocuru";

// The first of the values which is set: an option, then a variable, for example
export const firstOf = (sources) => pipe(all(sources), find(Boolean));

export const env = (name) => () => process.env[name];
