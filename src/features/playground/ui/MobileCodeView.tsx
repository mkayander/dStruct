"use client";
import Head from "next/head";
import React, { useState } from "react";

import { ArgsEditor } from "#/features/argsEditor/ui/ArgsEditor";
import { CodePanel } from "#/features/codeRunner/ui/CodePanel";
import { useProjectPanelData } from "#/features/project/hooks/useProjectPanelData";
import { ProjectInfo } from "#/features/project/ui/ProjectInfo";
import { TestCaseSelectBar } from "#/features/project/ui/TestCaseSelectBar";
import { useI18nContext } from "#/shared/hooks/useI18nContext";

import { CollapsiblePanel } from "./CollapsiblePanel";
import styles from "./layout.module.css";

type MobileCodeViewProps = {
  short: boolean;
  onRunComplete: () => void;
};

export const MobileCodeView: React.FC<MobileCodeViewProps> = ({
  onRunComplete,
  short,
}) => {
  const { selectedProject, selectedCase } = useProjectPanelData();

  const { LL } = useI18nContext();
  const [collapsed, setCollapsed] = useState(true);
  const [compactCollapsed, setCompactCollapsed] = useState(true);
  const argsHeader = (
    <div className={styles.clip}>
      <ProjectInfo project={selectedProject.data} />
    </div>
  );

  return (
    <div className={styles.stack}>
      <Head>
        <title>
          {selectedProject.data
            ? `${selectedProject.data.title} - dStruct Playground`
            : "dStruct Playground"}
        </title>
      </Head>
      <CollapsiblePanel
        header={argsHeader}
        toggleLabel={LL.ARGUMENTS()}
        collapsed={short ? compactCollapsed : collapsed}
        onToggle={short ? setCompactCollapsed : setCollapsed}
      >
        <div className={styles.arguments}>
          <TestCaseSelectBar selectedProject={selectedProject} />
          <ArgsEditor selectedCase={selectedCase} />
        </div>
      </CollapsiblePanel>

      <div className={styles.grow}>
        <CodePanel onRunComplete={onRunComplete} />
      </div>
    </div>
  );
};
