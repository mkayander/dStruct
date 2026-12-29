import CloudDone from "@mui/icons-material/CloudDone";
import CloudQueue from "@mui/icons-material/CloudQueue";
import CloudSync from "@mui/icons-material/CloudSync";
import SaveOutlined from "@mui/icons-material/SaveOutlined";
import SdCardAlert from "@mui/icons-material/SdCardAlert";
import { Tooltip } from "@mui/material";
import React from "react";

import { useI18nContext } from "#/shared/hooks";

export enum EditorState {
  INITIAL,
  PENDING_CHANGES,
  SAVED_ON_SERVER,
  LOCAL,
  MEMORY_ONLY,
}

type EditorStateIconProps = {
  state: EditorState;
  isLoading?: boolean;
};

export const EditorStateIcon: React.FC<EditorStateIconProps> = ({
  state,
  isLoading,
}) => {
  const { LL } = useI18nContext();
  let icon: React.ReactElement;
  let text: string;

  if (isLoading) {
    icon = <CloudSync />;
    text = `${LL.SYNCING_WITH_SERVER()}...`;
  } else {
    switch (state) {
      case EditorState.INITIAL:
        return null;
      case EditorState.SAVED_ON_SERVER:
        icon = <CloudDone />;
        text = `${LL.SAVED_IN_THE_CLOUD()} ✅`;
        break;

      case EditorState.PENDING_CHANGES:
        icon = <CloudQueue />;
        text = `${LL.PENDING_CHANGES()}...`;
        break;

      case EditorState.LOCAL:
        icon = <SaveOutlined titleAccess={LL.DRAFT_SAVED_LOCALLY()} />;
        text = LL.DRAFT_SAVED_LOCALLY();
        break;
      case EditorState.MEMORY_ONLY:
        icon = (
          <SdCardAlert color="warning" titleAccess={LL.DRAFT_MEMORY_ONLY()} />
        );
        text = LL.DRAFT_MEMORY_ONLY();
        break;
    }
  }

  return (
    <Tooltip
      title={text.split("\n").map((str) => (
        <div key={str}>{str}</div>
      ))}
      arrow
      placement="left"
    >
      {icon}
    </Tooltip>
  );
};
