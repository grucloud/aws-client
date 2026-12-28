import { keys } from "riocuru";
import { byName } from "@grucloud/aws-client-core";
import * as bindings from "./operations.js";
import { vpcLattice as namedVpcLattice } from "./vpc-lattice.js";

const { model, ...actions } = bindings;

export const operations = Object.freeze(keys(actions));

export const vpcLattice = byName({ factory: namedVpcLattice, actions });
