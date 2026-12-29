export type RecordValue = {
  kind: string;
  fields: Record<string, unknown>;
  $id: number;
  more: boolean;
};
export function container(value: unknown): value is RecordValue {
  return (
    !!value &&
    typeof value === "object" &&
    "fields" in value &&
    value.fields !== null &&
    typeof value.fields === "object" &&
    "kind" in value &&
    typeof value.kind === "string" &&
    "$id" in value &&
    Number.isSafeInteger(value.$id)
  );
}
