"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";

import { caseSlice } from "#/entities/argument/model/caseSlice";
import { useI18nContext } from "#/shared/hooks";
import { Field } from "#/shared/ui/molecules/Field";
import { Control, Glyph } from "#/shared/ui/studio/Controls";
import { Modal } from "#/shared/ui/studio/Modal";
import dialog from "#/shared/ui/studio/modal.module.css";
import { useAppDispatch } from "#/store/hooks";

import styles from "./arguments.module.css";

const SAVE_DEBOUNCE_MS = 300;

type ArgumentRenameSuffixProps = {
  argumentId: string;
  labelDraft: string;
};

const normalizeLabel = (raw: string): string | undefined => {
  const trimmed = raw.trim();
  return trimmed === "" ? undefined : trimmed;
};

export const ArgumentRenameSuffix: React.FC<ArgumentRenameSuffixProps> = ({
  argumentId,
  labelDraft,
}) => {
  const { LL } = useI18nContext();
  const dispatch = useAppDispatch();

  const [anchorEl, setAnchorEl] = useState<HTMLElement | null>(null);
  const [localDraft, setLocalDraft] = useState(labelDraft);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const flushLabelToStore = useCallback(
    (raw: string) => {
      dispatch(
        caseSlice.actions.updateArgumentLabel({
          name: argumentId,
          label: normalizeLabel(raw),
        }),
      );
    },
    [argumentId, dispatch],
  );

  // Debounce open-popover edits and flush on close so the last keystroke is saved.
  useEffect(() => {
    if (!anchorEl) return;

    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
    }
    debounceRef.current = setTimeout(() => {
      debounceRef.current = null;
      flushLabelToStore(localDraft);
    }, SAVE_DEBOUNCE_MS);

    return () => {
      if (debounceRef.current) {
        clearTimeout(debounceRef.current);
        debounceRef.current = null;
      }
    };
  }, [anchorEl, flushLabelToStore, localDraft]);

  const handleOpen = useCallback(
    (event: React.MouseEvent<HTMLElement>) => {
      setLocalDraft(labelDraft);
      setAnchorEl(event.currentTarget);
    },
    [labelDraft],
  );

  const handleClose = useCallback(() => {
    if (debounceRef.current) {
      clearTimeout(debounceRef.current);
      debounceRef.current = null;
    }
    flushLabelToStore(localDraft);
    setAnchorEl(null);
  }, [flushLabelToStore, localDraft]);

  const open = Boolean(anchorEl);

  return (
    <>
      <Control
        className={styles.tool}
        title={LL.ARGUMENT_RENAME()}
        aria-label={LL.ARGUMENT_RENAME()}
        onClick={handleOpen}
      >
        <Glyph name="edit" />
      </Control>
      <Modal open={open} title={LL.ARGUMENT_RENAME()} onClose={handleClose}>
        <form
          className={dialog.form}
          onSubmit={(event) => {
            event.preventDefault();
            handleClose();
          }}
        >
          <Field
            autoFocus
            label={LL.ARGUMENT_DISPLAY_NAME()}
            value={localDraft}
            onChange={(event) => setLocalDraft(event.target.value)}
            placeholder={LL.ARGUMENT_DISPLAY_NAME_PLACEHOLDER()}
            helperText={LL.ARGUMENT_DISPLAY_NAME_HELPER()}
          />
          <div className={dialog.actions}>
            <Control type="submit" data-primary="true">
              {LL.UPDATE()}
            </Control>
          </div>
        </form>
      </Modal>
    </>
  );
};
export const argumentRenameEndAdornment = (
  argumentId: string,
  labelDraft: string,
) => <ArgumentRenameSuffix argumentId={argumentId} labelDraft={labelDraft} />;
