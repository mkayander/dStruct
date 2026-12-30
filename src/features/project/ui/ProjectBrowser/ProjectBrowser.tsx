import Link from "next/link";
import React, { useCallback, useEffect, useLayoutEffect, useRef } from "react";

import { localePathForPage } from "#/i18n/localePathForPage";
import { useI18nContext, usePlaygroundSlugs } from "#/shared/hooks";
import { Control, Glyph } from "#/shared/ui/studio/Controls";
import ui from "#/shared/ui/studio/controls.module.css";

import styles from "./browser.module.css";
import { ProjectBrowserContent } from "./ProjectBrowserContent";
import { useProjectBrowserContext } from "./ProjectBrowserContext";

type ProjectBrowserProps = {
  onSelectProject?: (projectSlug: string) => void;
};

export const ProjectBrowser: React.FC<ProjectBrowserProps> = ({
  onSelectProject,
}) => {
  const { LL, locale } = useI18nContext();

  const { isOpen, closeBrowser } = useProjectBrowserContext();
  const { setProject } = usePlaygroundSlugs();

  const handleSelectProject = useCallback(
    (slug: string) => {
      closeBrowser(); // Close immediately (setState); setProject nav will overwrite closeBrowser nav
      void setProject(slug);
      onSelectProject?.(slug);
    },
    [closeBrowser, onSelectProject, setProject],
  );

  const handleClose = useCallback(() => {
    closeBrowser();
  }, [closeBrowser]);

  const searchInputRef = useRef<HTMLInputElement | null>(null);

  const dialog = useRef<HTMLDialogElement>(null);
  // Restore focus to the launcher on close. Native cancel handles the topmost dialog.
  useLayoutEffect(() => {
    const panel = dialog.current;
    if (!panel || !isOpen) return;
    panel.showModal();
    return () => panel.close();
  }, [isOpen]);
  // Redirect Find to project search while browsing.
  useEffect(() => {
    if (!isOpen) return;

    const handleKeyDown = (ev: KeyboardEvent) => {
      // Ctrl/Cmd + F to focus search
      if ((ev.ctrlKey || ev.metaKey) && ev.key === "f") {
        ev.preventDefault();
        searchInputRef.current?.focus();
        return;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, handleClose]);

  return (
    <dialog
      aria-label="Project browser"
      className={ui.theme + " " + styles.drawer}
      ref={dialog}
      onCancel={(event) => {
        event.preventDefault();
        handleClose();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) handleClose();
      }}
    >
      {isOpen && (
        <div className={styles.sheet}>
          <header className={styles.header}>
            <h2>{LL.PROJECT_BROWSER()}</h2>
            <Link href={localePathForPage(locale, "/projects")}>
              {LL.HOME_SECTION_TRY_DEMOS()}
            </Link>
            <Control onClick={handleClose} aria-label="Close project browser">
              <Glyph name="close" />
            </Control>
          </header>
          <ProjectBrowserContent
            onSelectProject={handleSelectProject}
            searchInputRef={searchInputRef}
          />
        </div>
      )}
    </dialog>
  );
};
