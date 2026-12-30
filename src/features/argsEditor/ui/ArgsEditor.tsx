"use client";

import type { OnDragEndResponder } from "@hello-pangea/dnd";
import React, { useEffect } from "react";
import { generate } from "short-uuid";

import {
  getArgumentDisplayLabel,
  isArgumentObjectValid,
} from "#/entities/argument/lib";
import { ArgumentType } from "#/entities/argument/model/argumentObject";
import {
  caseSlice,
  selectCaseArguments,
  selectCaseIsEdited,
} from "#/entities/argument/model/caseSlice";
import type {
  ArgumentObject,
  ArgumentObjectMap,
} from "#/entities/argument/model/types";
import { AddArgumentButton } from "#/features/argsEditor/ui/AddArgumentButton";
import { ArgInput } from "#/features/argsEditor/ui/ArgInput";
import { ArgumentTypeSelect } from "#/features/argsEditor/ui/ArgumentTypeSelect";
import { DraggableArgsList } from "#/features/argsEditor/ui/DraggableArgsList";
import { DraggableItem } from "#/features/argsEditor/ui/DraggableItem";
import { useSolutionParameterNames } from "#/features/codeRunner/hooks/useSolutionParameterNames";
import { selectIsEditable } from "#/features/project/model/projectSlice";
import { editorSlice } from "#/features/treeViewer/model/editorSlice";
import type { UseTRPCQueryResult } from "#/server/api/trpc";
import { api } from "#/shared/api";
import type { RouterOutputs } from "#/shared/api";
import { useMobileLayout } from "#/shared/hooks";
import { usePlaygroundSlugs } from "#/shared/hooks";
import { useI18nContext } from "#/shared/hooks";
import { usePrevious } from "#/shared/hooks";
import { useSnackbar } from "#/shared/ui/providers/ClientSnackbarProvider";
import { Control, Glyph } from "#/shared/ui/studio/Controls";
import ui from "#/shared/ui/studio/controls.module.css";
import { useAppDispatch, useAppSelector } from "#/store/hooks";

import styles from "./arguments.module.css";

type ArgsEditorProps = {
  selectedCase: UseTRPCQueryResult<RouterOutputs["project"]["getCaseBySlug"]>;
};

export const ArgsEditor: React.FC<ArgsEditorProps> = ({ selectedCase }) => {
  const { LL } = useI18nContext();
  const dispatch = useAppDispatch();
  const { enqueueSnackbar } = useSnackbar();
  const { caseSlug } = usePlaygroundSlugs();
  const isMobile = useMobileLayout();
  const prevCaseSlug = usePrevious(caseSlug);
  const args = useAppSelector(selectCaseArguments);
  const parameterNames = useSolutionParameterNames();
  const isEditable = useAppSelector(selectIsEditable);
  const isCaseEdited = useAppSelector(selectCaseIsEdited);

  const trpcUtils = api.useUtils();

  const updateCase = api.project.updateCase.useMutation();

  // Reset playback when loading the selected case.
  useEffect(() => {
    if (
      caseSlug &&
      selectedCase.data?.args &&
      isArgumentObjectValid(selectedCase.data.args)
    ) {
      dispatch(
        caseSlice.actions.setArguments({
          projectId: selectedCase.data.projectId,
          caseId: selectedCase.data.id,
          data: Object.values(selectedCase.data.args),
          resetInfoState: caseSlug !== prevCaseSlug,
        }),
      );
      dispatch(editorSlice.actions.reset());
    } else {
      dispatch(caseSlice.actions.clear());
    }
  }, [
    prevCaseSlug,
    caseSlug,
    dispatch,
    selectedCase.data?.projectId,
    selectedCase.data?.id,
    selectedCase.data?.args,
  ]);

  // Save settled edits and ignore responses for superseded drafts.
  useEffect(() => {
    if (!isEditable || !selectedCase.data || !isCaseEdited) return;

    let isCancelled = false;
    const timeoutId = setTimeout(async () => {
      try {
        if (!selectedCase.data) return; // Additional safety check

        const data = await updateCase.mutateAsync({
          projectId: selectedCase.data.projectId,
          caseId: selectedCase.data.id,
          args: args.reduce<ArgumentObjectMap>((acc, arg) => {
            acc[arg.name] = arg;
            return acc;
          }, {}),
        });
        if (!isCancelled) {
          trpcUtils.project.getCaseBySlug.setData(
            { projectId: data.projectId, slug: data.slug },
            data,
          );
        }
      } catch (error: unknown) {
        if (error instanceof Error) {
          enqueueSnackbar(error.message, {
            variant: "error",
          });
        }
        console.error("Failed to update case arguments: ", error);
      }
    }, 500);

    return () => {
      clearTimeout(timeoutId);
      isCancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [args]);

  const handleAddArg = () => {
    dispatch(
      caseSlice.actions.addArgument({
        name: generate(),
        type: ArgumentType.BINARY_TREE,
        order: args.length,
        input: "[]",
      }),
    );
  };

  const handleDeleteArg = (arg: ArgumentObject) => {
    dispatch(caseSlice.actions.removeArgument(arg));
  };

  const handleArgTypeChange = (arg: ArgumentObject, type: ArgumentType) => {
    dispatch(caseSlice.actions.updateArgument({ ...arg, type, input: "" }));
  };

  const handleDragEnd: OnDragEndResponder = (result) => {
    if (!result.destination || result.destination.index === result.source.index)
      return;

    dispatch(
      caseSlice.actions.reorderArgument({
        oldIndex: result.source.index,
        newIndex: result.destination.index,
      }),
    );
  };

  const isLoading = selectedCase.isLoading || updateCase.isPending;

  const addButton =
    isEditable && caseSlug ? (
      <AddArgumentButton onClick={handleAddArg} title={LL.ADD_ARGUMENT()} />
    ) : null;

  return (
    <div
      className={ui.theme + " " + styles.args}
      role="group"
      aria-label={LL.ARGUMENTS()}
    >
      {(isLoading ||
        (isMobile ? addButton : isEditable || args.length !== 1)) && (
        <div className={styles.head} aria-busy={isLoading}>
          {!isMobile && LL.ARGUMENTS()}
          {isLoading && <span>…</span>}
          {isMobile && addButton}
        </div>
      )}
      <DraggableArgsList
        onDragEnd={handleDragEnd}
        renderAddButton={() => (isMobile ? null : addButton)}
      >
        {args.map((arg, index) => (
          <DraggableItem
            key={arg.name}
            id={arg.name}
            index={index}
            isDragDisabled={!isEditable}
          >
            {(provided) => (
              <div className={styles.row}>
                {isEditable && (
                  <span
                    {...provided.dragHandleProps}
                    aria-label={getArgumentDisplayLabel(arg, parameterNames)}
                    className={styles.grip}
                  >
                    <Glyph name="grip" />
                  </span>
                )}
                <ArgInput arg={arg} parameterNames={parameterNames} />
                {isEditable && (
                  <div className={styles.actions}>
                    <ArgumentTypeSelect
                      value={arg.type}
                      onChange={(type) => handleArgTypeChange(arg, type)}
                    />
                    <Control
                      className={styles.tool}
                      title={LL.DELETE_X_ARGUMENT({
                        name: getArgumentDisplayLabel(arg, parameterNames),
                      })}
                      onClick={() => handleDeleteArg(arg)}
                    >
                      <Glyph name="trash" />
                    </Control>
                  </div>
                )}
              </div>
            )}
          </DraggableItem>
        ))}
      </DraggableArgsList>
    </div>
  );
};
