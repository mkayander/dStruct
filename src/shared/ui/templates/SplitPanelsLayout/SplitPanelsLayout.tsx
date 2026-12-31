"use client";

import React, { useState } from "react";
import { Group, Panel, type PanelProps } from "react-resizable-panels";

import { PLAYGROUND_DESKTOP_APP_BAR_HEIGHT } from "#/features/appBar/constants";
import { useMediaMatch } from "#/shared/hooks/useMediaMatch";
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
  const narrow = useMediaMatch("(max-width: 959px)");
  const tall = useMediaMatch("(min-height: 920px)");
  return (
    <Root
      className={styles.split}
      style={{
        height: `calc(100dvh - ${PLAYGROUND_DESKTOP_APP_BAR_HEIGHT}px)`,
      }}
    >
      <Group autoSave="main-horizontal" orientation="horizontal">
        <Panel defaultSize={narrow ? "50%" : "60%"} minSize="280px">
          <Group autoSave="main-vertical-left" orientation="vertical">
            <ControlledPanel
              defaultSize={tall ? "190px" : "25%"}
              Child={TopLeft}
            />
            <ResizeHandle />
            <ControlledPanel Child={BottomLeft} />
          </Group>
        </Panel>
        <ResizeHandle />
        <Panel
          defaultSize={narrow ? "50%" : "40%"}
          minSize={narrow ? "46%" : "320px"}
        >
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
