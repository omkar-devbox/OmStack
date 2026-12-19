/** Leaf types that cannot be traversed further when building nested field paths. */
type Primitive = string | number | boolean | bigint | symbol | null | undefined | Date | File | Blob | RegExp | FileList;
/** Evaluates to true for fixed-length tuples and false for open-ended arrays. */
type IsTuple<T extends readonly unknown[]> = number extends T["length"] ? false : true;
/** Extracts only the numeric index keys belonging to a tuple, excluding array prototype keys. */
type TupleKeys<T extends readonly unknown[]> = Exclude<keyof T, keyof unknown[]>;
/** Detects open string-indexed records (e.g. `Record<string, unknown>`) where any key is valid. */
type IsPlainRecord<T> = string extends keyof T ? true : false;
/** Lookup table used to decrement recursion depth and prevent TS instantiation-depth errors. */
type DepthPrev = [never, 0, 1, 2, 3, 4, 5];
/**
 * Recursively computes all valid dot-separated field paths for form state `T`.
 * Stops at depth `D` (default 5) to keep type checking bounded on circular/deep types.
 */
export type FieldPath<T, D extends number = 5> = [D] extends [never] ? string : T extends Primitive ? never : T extends readonly (infer U)[] ? IsTuple<T> extends true ? {
    [K in TupleKeys<T> & string]: K | `${K}.${FieldPath<T[K], DepthPrev[D]>}`;
}[TupleKeys<T> & string] : `${number}` | `${number}.${FieldPath<U, DepthPrev[D]>}` : IsPlainRecord<T> extends true ? string : {
    [K in keyof T & (string | number)]: T[K] extends Primitive ? `${K}` : `${K}` | `${K}.${FieldPath<T[K], DepthPrev[D]>}`;
}[keyof T & (string | number)];
/** Resolves the value type stored at dot-separated path `P` inside form state `T`. */
export type FieldPathValue<T, P extends string> = IsPlainRecord<T> extends true ? unknown : P extends `${infer K}.${infer Rest}` ? K extends keyof T ? FieldPathValue<NonNullable<T[K]>, Rest> : K extends `${number}` ? T extends readonly (infer U)[] ? FieldPathValue<NonNullable<U>, Rest> : unknown : unknown : P extends keyof T ? T[P] : P extends `${number}` ? T extends readonly (infer U)[] ? U : unknown : unknown;
/** Extracts the item type from an array or readonly array type. */
export type ArrayElement<A> = A extends readonly (infer Item)[] ? Item : unknown;
/**
 * Recursively computes all dot-separated paths in `T` that point to array fields.
 * Stops at depth `D` (default 5) to avoid excessive type instantiation.
 */
export type ArrayPath<T, D extends number = 5> = [D] extends [never] ? string : T extends Primitive ? never : T extends readonly (infer U)[] ? `${number}.${ArrayPath<U, DepthPrev[D]>}` : IsPlainRecord<T> extends true ? string : {
    [K in keyof T & (string | number)]: NonNullable<T[K]> extends readonly (infer U)[] ? `${K}` | `${K}.${number}.${ArrayPath<U, DepthPrev[D]>}` : NonNullable<T[K]> extends Primitive ? never : `${K}.${ArrayPath<NonNullable<T[K]>, DepthPrev[D]>}`;
}[keyof T & (string | number)];
export {};
