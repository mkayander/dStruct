"use client";

import React, { useEffect, useState } from "react";

import { Field, type FieldProps } from "./Field";

type DebouncedInputProps = Omit<FieldProps, "onChange"> & {
  value: string;
  onChange: (value: string) => void;
  timeout?: number;
};

export const DebouncedInput: React.FC<DebouncedInputProps> = ({
  value,
  onChange,
  timeout,

  ...restProps
}) => {
  const [rawInput, setRawInput] = useState<string>(value);
  const [hasPendingChanges, setHasPendingChanges] = useState<boolean>(false);
  const [syncedExternalValue, setSyncedExternalValue] = useState(value);

  if (value !== syncedExternalValue) {
    setSyncedExternalValue(value);
    if (!hasPendingChanges) {
      setRawInput(value);
    }
  }

  const [composing, setComposing] = useState(false);
  // Persist only settled edits so IME composition and external updates cannot submit partial input.
  useEffect(() => {
    if (composing || !hasPendingChanges) return;
    const timeoutId = setTimeout(() => {
      setHasPendingChanges(false);
      if (rawInput === value) return;

      onChange(rawInput);
    }, timeout ?? 500);

    return () => {
      clearTimeout(timeoutId);
    };
  }, [onChange, rawInput, composing, hasPendingChanges, timeout, value]);

  const handleChange = (ev: React.ChangeEvent<HTMLInputElement>) => {
    setRawInput(ev.target.value);
    setHasPendingChanges(true);
  };

  return (
    <Field
      {...restProps}
      value={rawInput}
      pending={hasPendingChanges}
      onChange={handleChange}
      onCompositionStart={() => setComposing(true)}
      onCompositionEnd={() => setComposing(false)}
    />
  );
};
