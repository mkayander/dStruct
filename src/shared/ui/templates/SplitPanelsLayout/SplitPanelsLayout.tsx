"use client";

import React, { useState } from "react";
import { Group, Panel, type PanelProps } from "react-resizable-panels";

import { PLAYGROUND_DESKTOP_APP_BAR_HEIGHT } from "#/features/appBar/constants";
import { ResizeHandle } from "#/shared/ui/atoms/ResizeHandle";

import styles from "../panels.module.css";

export type SplitPanelsLayoutProps = {
  component?: "div" | "section" | "main" | "article" | "aside";
  TopLeft: PanelContent;
  TopRight: PanelContent;
  BottomLeft: PanelContent;
  BottomRight: PanelContent;
};

export type PanelContentProps = {
  verticalSize?: number;
};
type PanelContent = React.FC<PanelContentProps>;

type ControlledPanelProps = PanelProps & {
  Child: PanelContent;
};

const ControlledPanel: React.FC<ControlledPanelProps> = ({
  Child,
  ...restProps
}) => {
  const [size, setSize] = useState(0);

  return (
    <Panel
      onResize={(size) => {
        setSize(size.asPercentage);
      }}
      {...restProps}
    >
      {<Child verticalSize={size} />}
    </Panel>
  );
};

export const SplitPanelsLayout: React.FC<SplitPanelsLayoutProps> = ({
  component: Root = "div",
  TopLeft,
  TopRight,
  BottomLeft,
  BottomRight,
}) => {
  return (
    <Root
      className={styles.split}
      style={{ height: `calc(100vh - ${PLAYGROUND_DESKTOP_APP_BAR_HEIGHT}px)` }}
    >
      <Group autoSave="main-horizontal" orientation="horizontal">
        <Panel defaultSize="60%">
          <Group autoSave="main-vertical-left" orientation="vertical">
            <ControlledPanel defaultSize="25%" Child={TopLeft} />
            <ResizeHandle />
            <ControlledPanel defaultSize="75%" Child={BottomLeft} />
          </Group>
        </Panel>
        <ResizeHandle />
        <Panel defaultSize="40%">
          <Group autoSave="main-vertical-right" orientation="vertical">
            <ControlledPanel defaultSize="74%" Child={TopRight} />
            <ResizeHandle />
            <ControlledPanel defaultSize="26%" Child={BottomRight} />
          </Group>
        </Panel>
      </Group>
    </Root>
  );
};
