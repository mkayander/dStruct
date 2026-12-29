"use client";

import dynamic from "next/dynamic";
import Link from "next/link";
import { createContext, useContext } from "react";

import { localePathForPage } from "#/i18n/localePathForPage";
import { useI18nContext } from "#/shared/hooks/useI18nContext";
import ui from "#/shared/ui/studio/controls.module.css";

// A dynamic import from the server page still includes the parser and
// inspector in ordinary exercise downloads. Split at this client boundary.
export const SandboxEntry = dynamic(
  () => import("./Sandbox").then((module) => module.Sandbox),
  { ssr: false },
);

const Availability = createContext(false);

export const SandboxAvailable: React.FC<
  React.PropsWithChildren<{ value: boolean }>
> = ({ value, children }) => (
  <Availability.Provider value={value}>{children}</Availability.Provider>
);

export const SandboxLink: React.FC = () => {
  const available = useContext(Availability);
  const { LL, locale } = useI18nContext();
  if (!available) return null;
  return (
    <Link
      className={ui.theme + " " + ui.control}
      prefetch={false}
      href={localePathForPage(locale, "/playground?view=sandbox")}
    >
      {LL.SANDBOX_OPEN()} ↗
    </Link>
  );
};
