"use client";

import Joi from "joi";
import React, { useState } from "react";

import { DebouncedInput } from "#/shared/ui/molecules/DebouncedInput";

import type { FieldProps } from "./Field";

type JsonInputProps = Omit<FieldProps, "onChange"> & {
  value: string;
  onChange: (value: string) => void;
  validationSchema: Joi.Schema;
  /** Debounce for persisting JSON text (passed to `DebouncedInput`). */
  timeout?: number;
  suffixSlot?: React.ReactNode;
};

export const JsonInput: React.FC<JsonInputProps> = ({
  onChange,
  validationSchema,
  timeout,
  suffixSlot,

  ...restProps
}) => {
  const [inputError, setInputError] = useState<string | null>(null);

  const handleChange = (value: string) => {
    onChange(value);

    if (!value) {
      setInputError(null);
    }

    try {
      const parsed = JSON.parse(value);
      Joi.assert(parsed, validationSchema);
      setInputError(null);
    } catch (error: unknown) {
      if (error instanceof Error) {
        setInputError(error.message);
      } else {
        setInputError("Unknown error");
        console.error(error);
      }
    }
  };

  return (
    <DebouncedInput
      placeholder="e.g.: [1,2,3,null,5]"
      onChange={handleChange}
      error={!!inputError}
      helperText={inputError}
      data-code=""
      timeout={timeout}
      suffix={suffixSlot}
      {...restProps}
    />
  );
};
