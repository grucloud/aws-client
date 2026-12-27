/// <reference types="node" />
import type { AttributeValue } from "./dynamodb.js";

// The values of JavaScript and the ones of DynamoDB, as in @aws-sdk/util-dynamodb

export interface NumberValue {
  readonly value: string;
}

/** A number which JavaScript would round */
export declare class NumberValueImpl implements NumberValue {
  value: string;
  constructor(value: number | bigint | string | { N: string });
  static from(value: number | bigint | string | { N: string }): NumberValueImpl;
  toAttributeValue(): { N: string };
  toBigInt(): bigint;
  toString(): string;
  valueOf(): string;
}

export type NativeAttributeBinary =
  | ArrayBuffer
  | Blob
  | Buffer
  | DataView
  | File
  | Int8Array
  | Uint8Array
  | Uint8ClampedArray
  | Int16Array
  | Uint16Array
  | Int32Array
  | Uint32Array
  | Float32Array
  | Float64Array
  | BigInt64Array
  | BigUint64Array;

export type NativeScalarAttributeValue =
  | null
  | undefined
  | boolean
  | number
  | NumberValue
  | bigint
  | NativeAttributeBinary
  | string;

export type NativeAttributeValue =
  | NativeScalarAttributeValue
  | { [key: string]: NativeAttributeValue }
  | NativeAttributeValue[]
  | Set<
      number | bigint | NumberValue | string | NativeAttributeBinary | undefined
    >
  | InstanceType<new (...args: any[]) => any>;

export interface marshallOptions {
  /** Empty texts, bytes and sets become NULL */
  convertEmptyValues?: boolean;
  removeUndefinedValues?: boolean;
  convertClassInstanceToMap?: boolean;
  /** Keeps the M or the L of the value itself */
  convertTopLevelContainer?: boolean;
  /** Without an error for the numbers that JavaScript rounds */
  allowImpreciseNumbers?: boolean;
}

export interface unmarshallOptions {
  /** true gives NumberValue, a function gets the text of the number */
  wrapNumbers?: boolean | ((value: string) => any);
  /** The data is one value, not an item */
  convertWithoutMapWrapper?: boolean;
}

export declare function convertToAttr(
  data: NativeAttributeValue,
  options?: marshallOptions,
): AttributeValue;

export declare function convertToNative(
  data: AttributeValue,
  options?: unmarshallOptions,
): NativeAttributeValue;

type Member<Name extends string> = Extract<
  AttributeValue,
  { [key in Name]: unknown }
>;

export declare function marshall(
  data: null,
  options?: marshallOptions,
): Member<"NULL">;
export declare function marshall(
  data: Set<bigint> | Set<number> | Set<NumberValue>,
  options?: marshallOptions,
): Member<"NS">;
export declare function marshall(
  data: Set<string>,
  options?: marshallOptions,
): Member<"SS">;
export declare function marshall(
  data: Set<NativeAttributeBinary>,
  options?: marshallOptions,
): Member<"BS">;
export declare function marshall(
  data: NativeAttributeBinary,
  options?: marshallOptions,
): Member<"B">;
export declare function marshall(
  data: boolean,
  options?: marshallOptions,
): Member<"BOOL">;
export declare function marshall(
  data: number | NumberValue | bigint,
  options?: marshallOptions,
): Member<"N">;
export declare function marshall(
  data: string,
  options?: marshallOptions,
): Member<"S">;
export declare function marshall(
  data: NativeAttributeValue[],
  options: marshallOptions & { convertTopLevelContainer: true },
): Member<"L">;
export declare function marshall(
  data: NativeAttributeValue[],
  options?: marshallOptions,
): AttributeValue[];
export declare function marshall(
  data:
    | Map<string, NativeAttributeValue>
    | Record<string, NativeAttributeValue>,
  options: marshallOptions & { convertTopLevelContainer: true },
): Member<"M">;
export declare function marshall(
  data:
    | Map<string, NativeAttributeValue>
    | Record<string, NativeAttributeValue>,
  options?: marshallOptions,
): Record<string, AttributeValue>;
export declare function marshall(data: any, options?: marshallOptions): any;

export declare function unmarshall(
  data: Record<string, AttributeValue> | AttributeValue,
  options?: unmarshallOptions,
): Record<string, NativeAttributeValue>;
