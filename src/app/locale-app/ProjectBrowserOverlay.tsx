"use client";

import dynamic from "next/dynamic";
import React, { useState } from "react";

import { useProjectBrowserContext } from "#/features/project/ui/ProjectBrowser/ProjectBrowserContext";

const ProjectBrowser = dynamic(
  () =>
    import("#/features/project/ui/ProjectBrowser/ProjectBrowser").then(
      (module) => ({ default: module.ProjectBrowser }),
    ),
  { ssr: false },
);

export const ProjectBrowserOverlay: React.FC = () => {
  const { isOpen } = useProjectBrowserContext();
  // Defer the chunk until the first open, then let Drawer handle exit and focus restoration.
  const [hasOpened, setHasOpened] = useState(isOpen);
  if (isOpen && !hasOpened) setHasOpened(true);
  return hasOpened ? <ProjectBrowser /> : null;
};
