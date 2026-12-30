"use client";

import Joi from "joi";
import React from "react";

import { getArgumentDisplayLabel } from "#/entities/argument/lib";
import { ArgumentType } from "#/entities/argument/model/argumentObject";
import { argumentTypeLabels } from "#/entities/argument/model/argumentTypeLabels";
import { caseSlice } from "#/entities/argument/model/caseSlice";
import type { ArgumentObject } from "#/entities/argument/model/types";
import { argumentRenameEndAdornment } from "#/features/argsEditor/ui/ArgumentRenameSuffix";
import { BooleanToggleInput } from "#/shared/ui/atoms/BooleanToggleInput";
import { DebouncedInput } from "#/shared/ui/molecules/DebouncedInput";
import { Field } from "#/shared/ui/molecules/Field";
import { JsonInput } from "#/shared/ui/molecules/JsonInput";
import { useAppDispatch } from "#/store/hooks";

import { GraphEdgeEditor } from "./GraphEdgeEditor";

const validationSchemaMap = {
  [ArgumentType.ARRAY]: Joi.array(),
  [ArgumentType.BINARY_TREE]: Joi.array().items(
    Joi.number().strict().allow(null),
  ),
  [ArgumentType.LINKED_LIST]: Joi.array().items(Joi.number()),
  [ArgumentType.MATRIX]: Joi.array().items(
    Joi.array().items(Joi.number().strict(), Joi.string()).messages({
      "array.includes":
        "Array item at {{#label}} must be either a number or a string",
    }),
    Joi.string(),
  ),
  [ArgumentType.OBJECT]: Joi.object().unknown(true),
  [ArgumentType.GRAPH]: Joi.array().items(
    Joi.array().min(2).max(3).items(Joi.number().strict()),
  ),
} as const;

export const ArgInput: React.FC<{
  arg: ArgumentObject;
  parameterNames?: readonly (string | undefined)[];
}> = ({ arg, parameterNames }) => {
  const dispatch = useAppDispatch();
  const inputLabel = `${getArgumentDisplayLabel(arg, parameterNames)} (${argumentTypeLabels[arg.type]})`;
  const renameSuffix = argumentRenameEndAdornment(arg.name, arg.label ?? "");

  const handleChange = (value: string) => {
    dispatch(
      caseSlice.actions.updateArgument({
        ...arg,
        input: value,
      }),
    );
  };

  switch (arg.type) {
    case ArgumentType.ARRAY:
    case ArgumentType.BINARY_TREE:
    case ArgumentType.LINKED_LIST:
    case ArgumentType.MATRIX:
    case ArgumentType.OBJECT:
    case ArgumentType.GRAPH:
      return (
        <JsonInput
          label={inputLabel}
          value={arg.input}
          onChange={handleChange}
          validationSchema={validationSchemaMap[arg.type]}

          placeholder={
            arg.type === ArgumentType.GRAPH
              ? "[[0,1],[1,2,5]]"
              : arg.type === ArgumentType.OBJECT
                ? '{"count":1}'
                : "[1,2,3,null,5]"
          }
          suffixSlot={
            <>
              {arg.type === ArgumentType.GRAPH && (
                <GraphEdgeEditor input={arg.input} onApply={handleChange} />
              )}
              {renameSuffix}
            </>
          }
          timeout={300}
        />
      );

    case ArgumentType.STRING:
      return (
        <DebouncedInput
          label={inputLabel}

          onChange={handleChange}
          value={arg.input}
          timeout={300}
          suffix={renameSuffix}
        />
      );

    case ArgumentType.BOOLEAN:
      return (
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <BooleanToggleInput
            label={inputLabel}
            value={arg.input}
            onChange={handleChange}
          />
          {renameSuffix}
        </div>
      );
  }

  return (
    <Field
      label={inputLabel}
      value={arg.input}
      type={arg.type === ArgumentType.NUMBER ? "number" : "text"}

      onChange={(ev) => handleChange(ev.target.value)}
      suffix={renameSuffix}
    />
  );
};
