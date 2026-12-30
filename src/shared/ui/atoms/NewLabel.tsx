import React from "react";

import { useI18nContext } from "#/shared/hooks";

type NewLabelProps = {
  createdAt: string;
};

export const NewLabel: React.FC<NewLabelProps> = ({ createdAt }) => {
  const { LL } = useI18nContext();
  const date = typeof createdAt === "string" ? new Date(createdAt) : createdAt;

  return (
    <small
      title={`Created at ${date.toLocaleString()}`}
      style={{ color: "var(--ds-action)" }}
    >
      {LL.NEW()}
    </small>
  );
};
