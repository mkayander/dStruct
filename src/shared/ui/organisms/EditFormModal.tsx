import type { useFormik } from "formik";
import React from "react";

import { useI18nContext } from "#/shared/hooks";
import { Control } from "#/shared/ui/studio/Controls";
import { Modal } from "#/shared/ui/studio/Modal";
import styles from "#/shared/ui/studio/modal.module.css";

export type EditModalProps = {
  open: boolean;
  title: string;
  summary: string;
  isDeleting: boolean;
  onClose: () => void;
  onDelete: () => void;
  formik: Pick<ReturnType<typeof useFormik>, "handleSubmit" | "isSubmitting">;
  children: React.ReactNode;
};

export const EditFormModal: React.FC<EditModalProps> = ({
  title,
  summary,
  isDeleting,
  onClose,
  onDelete,
  formik,
  children,
  ...props
}) => {
  const { LL } = useI18nContext();

  return (
    <Modal {...props} title={title} onClose={onClose}>
      <form className={styles.form} onSubmit={formik.handleSubmit}>
        <p>{summary}</p>
        {children}
        <div className={styles.actions}>
          <Control
            className={styles.danger}
            disabled={isDeleting || formik.isSubmitting}
            onClick={onDelete}
          >
            {LL.DELETE()}
          </Control>
          <Control onClick={onClose}>{LL.CANCEL()}</Control>
          <Control
            type="submit"
            data-primary="true"
            disabled={isDeleting || formik.isSubmitting}
          >
            {LL.UPDATE()}
          </Control>
        </div>
      </form>
    </Modal>
  );
};
