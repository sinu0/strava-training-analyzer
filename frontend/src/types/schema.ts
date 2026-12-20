import type { components } from '@/api/generated/schema';

export type Schemas = components['schemas'];

type DeepRequired<T> = T extends readonly (infer U)[]
  ? DeepRequired<U>[]
  : T extends object
    ? { [K in keyof T]-?: DeepRequired<T[K]> }
    : T;

/**
 * Backend DTO as the frontend uses it. springdoc marks every field optional and has no nullability, so
 * plain scalars are taken from the schema as present, while fields that are nullable, optional or narrowed
 * (`O`) are restated by hand. Keys in `O` must exist in the schema, so a renamed or removed field fails to compile.
 */
export type ApiShape<S, O extends { [K in keyof O]: K extends keyof S ? unknown : never } = object> = Omit<
  DeepRequired<S>,
  keyof O
> &
  O;
