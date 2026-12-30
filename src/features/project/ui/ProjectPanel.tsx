import Head from "next/head";
import React, { useState } from "react";

import { ArgsEditor } from "#/features/argsEditor/ui/ArgsEditor";
import { useProjectPanelData } from "#/features/project/hooks/useProjectPanelData";
import { useProjectBrowserContext } from "#/features/project/ui/ProjectBrowser/ProjectBrowserContext";
import { TestCaseSelectBar } from "#/features/project/ui/TestCaseSelectBar";
import { SandboxLink } from "#/features/sandbox/SandboxLink";
import { useI18nContext } from "#/shared/hooks/useI18nContext";
import { LoadingSkeletonOverlay } from "#/shared/ui/atoms/LoadingSkeletonOverlay";
import { Glyph } from "#/shared/ui/studio/Controls";
import { PanelWrapper } from "#/shared/ui/templates/PanelWrapper";

import styles from "./project.module.css";
import { ProjectInfo } from "./ProjectInfo";
import { ProjectModal } from "./ProjectModal";

export const ProjectPanel: React.FC = () => {
  const { LL } = useI18nContext();

  const { session, isEditable, selectedProject, selectedCase } =
    useProjectPanelData();

  const { openBrowser } = useProjectBrowserContext();

  const [isProjectModalOpen, setIsProjectModalOpen] = useState(false);
  const [isModalEditMode, setIsModalEditMode] = useState(false);

  const handleCreateProject = () => {
    setIsModalEditMode(false);
    setIsProjectModalOpen(true);
  };

  const handleEditProject = () => {
    setIsModalEditMode(true);
    setIsProjectModalOpen(true);
  };

  return (
    <PanelWrapper>
      <Head>
        <title>
          {selectedProject.data
            ? `${selectedProject.data?.title} - dStruct Playground`
            : "dStruct Playground"}
        </title>
      </Head>
      <ProjectModal
        open={isProjectModalOpen}
        onClose={() => setIsProjectModalOpen(false)}
        isEditMode={isModalEditMode}
        currentProject={selectedProject.data}
      />
      <LoadingSkeletonOverlay />
      <header className={styles.header}>
        <div className={styles.title}>
          <ProjectInfo project={selectedProject.data} />
        </div>
        <button
          type="button"
          onClick={openBrowser}
          aria-label={LL.PROJECT_BROWSER()}
          title={LL.PROJECT_BROWSER()}
        >
          <Glyph name="folder" />
        </button>
        {isEditable && (
          <button
            type="button"
            onClick={handleEditProject}
            aria-label={LL.EDIT_SELECTED_PROJECT()}
            title={LL.EDIT_SELECTED_PROJECT()}
          >
            <Glyph name="edit" />
          </button>
        )}
        {session.data && (
          <button
            type="button"
            onClick={handleCreateProject}
            aria-label={LL.CREATE_NEW_PROJECT()}
            title={LL.CREATE_NEW_PROJECT()}
          >
            <Glyph name="plus" />
          </button>
        )}
      </header>
      <div className={styles.body}>
        <SandboxLink />
        <TestCaseSelectBar selectedProject={selectedProject} />
        <ArgsEditor selectedCase={selectedCase} />
      </div>
    </PanelWrapper>
  );
};
