import { provide } from "./keep.js";
import { fromEnvironment } from "./sources.js";

// The credentials of the variables, read at each call as in the AWS SDK
export const fromEnv = provide(fromEnvironment);
