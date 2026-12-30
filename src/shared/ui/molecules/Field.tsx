import React, { useId } from "react";

import styles from "./field.module.css";

export type FieldProps = React.ComponentPropsWithRef<"input"> & {
  label: string;
  helperText?: React.ReactNode;
  error?: boolean;
  suffix?: React.ReactNode;
  leading?: React.ReactNode;
  pending?: boolean;
};
export function Field({
  label,
  helperText,
  error,
  suffix,
  leading,
  pending,
  id,
  ...props
}: FieldProps) {
  const uid = useId();
  const name = id ?? uid;
  return (
    <div className={styles.field}>
      <label htmlFor={name}>{label}</label>
      <div className={styles.control} data-error={error || undefined}>
        {leading}
        <input
          {...props}
          id={name}
          aria-invalid={error || undefined}
          aria-describedby={
            helperText ? uid + "-help" : props["aria-describedby"]
          }
          aria-busy={pending || undefined}
        />
        {suffix}
      </div>
      {helperText && (
        <small id={uid + "-help"} role={error ? "alert" : undefined}>
          {helperText}
        </small>
      )}
    </div>
  );
}
export function Description({
  label,
  helperText,
  error,
  id,
  ...props
}: React.ComponentProps<"textarea"> &
  Pick<FieldProps, "label" | "error" | "helperText">) {
  const uid = useId();
  return (
    <div className={styles.field}>
      <label htmlFor={id ?? uid}>{label}</label>
      <div className={styles.control} data-error={error || undefined}>
        <textarea
          rows={3}
          {...props}
          id={id ?? uid}
          aria-invalid={error || undefined}
          aria-describedby={helperText ? uid + "-help" : undefined}
        />
      </div>
      {helperText && (
        <small id={uid + "-help"} role={error ? "alert" : undefined}>
          {helperText}
        </small>
      )}
    </div>
  );
}
