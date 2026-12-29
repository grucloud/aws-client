/* eslint-disable riocuru/no-class, riocuru/no-multiple-params -- The API of @smithy/node-http-handler. */
import {
  and,
  eq,
  get,
  identity,
  isEmpty,
  isFunction,
  lt,
  noop,
  pipe,
  switchCase,
  when,
} from "riocuru";

// A client gives its logger with this key: the one of the handler is kept.
const LOGGER = Symbol.for("logger");

// @smithy/defaultSocketTimeout: a client only has a value for its own handler.
const DEFAULT_TIMEOUT = Symbol.for("@smithy/defaultSocketTimeout");

export const defaultSocketTimeout = pipe(
  get("defaultSocketTimeout"),
  switchCase(and(Number.isFinite, lt(0)), identity, undefined),
);

// { config, key, value } => what changes
const toChange = switchCase(
  eq(get("key"), LOGGER),
  ({ config, value }) => ({ logger: config.logger ?? value }),
  eq(get("key"), DEFAULT_TIMEOUT),
  ({ config, value }) => ({
    defaultSocketTimeout: defaultSocketTimeout(config) ?? value,
  }),
  ({ key, value }) => ({ [key]: value }),
);

// The options of a handler: an object, or a function which gives it or its promise
export class Configurable {
  // A handler, or the options of a new one
  static create(instanceOrOptions) {
    return pipe(
      { instanceOrOptions },
      switchCase(
        pipe(get("instanceOrOptions.handle"), isFunction),
        get("instanceOrOptions"),
        () => new this(instanceOrOptions),
      ),
    );
  }

  constructor({ options, toConfig }) {
    this.toConfig = pipe(when(isEmpty, {}), toConfig);
    pipe(
      { options },
      switchCase(
        pipe(get("options"), isFunction),
        () => this.load(options),
        () => this.configure(options),
      ),
    );
  }

  configure(options) {
    this.config = this.toConfig(options);
    return this.config;
  }

  // The error of the function is the one of each request.
  load(getOptions) {
    this.loading = Promise.try(
      pipe(getOptions, (options) => this.configure(options)),
    );
    this.loading.catch(noop);
  }

  getConfig() {
    return this.config ?? this.loading;
  }

  update({ config, key, value }) {
    return this.configure({ ...config, ...toChange({ config, key, value }) });
  }

  // For the next requests
  updateHttpClientConfig(key, value) {
    pipe(
      this,
      switchCase(
        get("config"),
        ({ config }) => {
          this.update({ config, key, value });
        },
        ({ loading }) => {
          this.loading = loading.then(() =>
            this.update({ config: this.config, key, value }),
          );
          this.loading.catch(noop);
        },
      ),
    );
  }

  httpHandlerConfigs() {
    return this.config ?? {};
  }
}
