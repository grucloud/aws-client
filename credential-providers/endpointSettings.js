import {
  all,
  applyTo,
  find,
  get,
  isFunction,
  not,
  pipe,
  eq,
  when,
} from "riocuru";

// The requests to STS and to SSO follow the settings of the endpoints of the AWS SDK.

// true, false, or undefined for another text: the next source is read
const toBoolean = (text) => pipe({ true: true, false: false }, get([text]));

const setting = ({ field, name }) =>
  pipe(
    all([
      pipe(
        get(["options", "clientConfig", field]),
        when(isFunction, applyTo()),
      ),
      () => toBoolean(process.env[`AWS_${name.toUpperCase()}`]),
      pipe(get(["settings", name]), toBoolean),
    ]),
    find(not(eq(undefined))),
    Boolean,
  );

// { options, settings: the first profile } => { useFipsEndpoint, useDualstackEndpoint }
export const endpointSettings = all({
  useFipsEndpoint: setting({
    field: "useFipsEndpoint",
    name: "use_fips_endpoint",
  }),
  useDualstackEndpoint: setting({
    field: "useDualstackEndpoint",
    name: "use_dualstack_endpoint",
  }),
});
