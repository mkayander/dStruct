"use client";
import { signIn, useSession } from "next-auth/react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useContext } from "react";
import React, { useState } from "react";

import { MOBILE_APPBAR_HEIGHT } from "#/features/appBar/constants";
import { selectIsAppBarScrolled } from "#/features/appBar/model/appBarSlice";
import { SidePanel } from "#/features/menuSidePanel/ui/SidePanel";
import { useMobilePlaygroundView } from "#/features/playground/hooks/useMobilePlaygroundView";
import { usePlaygroundMobileLayout } from "#/features/playground/hooks/usePlaygroundMobileLayout";
import { useOptionalProjectBrowserContext } from "#/features/project/ui/ProjectBrowser/ProjectBrowserContext";
import { useI18nContext, useRoutePathname } from "#/shared/hooks";
import { useProfileImageUploader } from "#/shared/hooks";
import { useHasMounted } from "#/shared/hooks/useHasMounted";
import { useMediaMatch } from "#/shared/hooks/useMediaMatch";
import { getImageUrl } from "#/shared/lib";
import { useSnackbar } from "#/shared/ui/providers/ClientSnackbarProvider";
import { Glyph } from "#/shared/ui/studio/Controls";
import { Modal } from "#/shared/ui/studio/Modal";
import { useAppSelector } from "#/store/hooks";

import { RuntimeDeviceHintContext } from "#/app/locale-app/RuntimeDeviceHintContext";

import styles from "./navigation.module.css";

function AccountPhoto({
  stored,
  provider,
  name,
}: {
  stored?: string | null;
  provider?: string | null;
  name?: string | null;
}) {
  const [failed, setFailed] = useState<string[]>([]);
  const photo = [stored ? getImageUrl(stored) : null, provider].find(
    (url) => url && !failed.includes(url),
  );
  if (!photo)
    return (
      <span className={styles.initial}>
        {Array.from(name?.trim() || "?")[0]?.toLocaleUpperCase()}
      </span>
    );
  return (
    <Image
      unoptimized
      key={photo}
      src={photo}
      alt={name ?? ""}
      referrerPolicy="no-referrer"
      width={32}
      height={32}
      onError={() => setFailed((previous) => [...previous, photo])}
    />
  );
}

export type MainAppBarProps = { position?: "sticky" | "fixed" };
export const MainAppBar: React.FC<MainAppBarProps> = ({
  position = "sticky",
}) => {
  const hint = useContext(RuntimeDeviceHintContext);
  const compact = useMediaMatch(
    "(max-width: 1199.95px)",
    hint?.ssrDeviceType === "mobile",
  );
  const [navOpen, setNavOpen] = useState(false);
  const currentPath = useRoutePathname();
  const isPlaygroundMobileLayout = usePlaygroundMobileLayout();
  const { LL } = useI18nContext();
  const { enqueueSnackbar } = useSnackbar();
  const hasMounted = useHasMounted();
  const router = useRouter();

  const [isSidePanelOpen, setIsSidePanelOpen] = useState(false);
  const projectBrowser = useOptionalProjectBrowserContext();
  const { currentView } = useMobilePlaygroundView();

  const isScrolled = useAppSelector(selectIsAppBarScrolled);
  const session = useSession();

  const isPlayground = currentPath.startsWith("/playground");
  const useMobilePlayground = isPlayground && isPlaygroundMobileLayout;

  const pages = [
    {
      name: LL.PLAYGROUND(),
      href: "/playground",
    },
    {
      name: LL.DAILY_PROBLEM_NAV(),
      href: "/daily",
    },
  ] as const;

  useProfileImageUploader(session);

  const handleSignIn = async () => {
    try {
      await signIn();
    } catch (error: unknown) {
      const message =
        error instanceof Error ? error.message : LL.SIGN_IN_FAILED();
      enqueueSnackbar(message, { variant: "error" });
    }
  };

  const handleOpenProjectBrowser = () => {
    if (projectBrowser) {
      projectBrowser.openBrowser();
      return;
    }

    router.push("/playground?view=browse");
  };

  const toolbarHeight = useMobilePlayground ? MOBILE_APPBAR_HEIGHT : 56;

  const links = pages.map((page) => (
    <Link
      key={page.href}
      href={page.href}
      prefetch={isPlayground ? false : undefined}
      data-testid={compact ? undefined : "app-bar-nav-" + page.href.slice(1)}
      aria-current={currentPath.startsWith(page.href) ? "page" : undefined}
      onClick={() => setNavOpen(false)}
    >
      {page.name}
    </Link>
  ));
  return (
    <>
      <SidePanel isOpen={isSidePanelOpen} setIsOpen={setIsSidePanelOpen} />
      <header
        className={styles.header}
        data-testid="app-bar"
        data-scrolled={isScrolled}
        style={{ position }}
      >
        <div className={styles.row} style={{ height: toolbarHeight }}>
          <Link
            className={styles.brand}
            href="/"
            prefetch={isPlayground ? false : undefined}
            data-testid="app-bar-home-link"
          >
            <Image
              alt={LL.DSTRUCT_LOGO()}
              src="/android-chrome-192x192.png"
              width={compact ? 24 : 32}
              height={compact ? 24 : 32}
            />
            {!compact && "dStruct"}
          </Link>
          {compact ? (
            <>
              <button
                aria-label={LL.MAIN_MENU()}
                aria-haspopup="dialog"
                data-testid="app-bar-compact-nav"
                onClick={() => setNavOpen(true)}
              >
                <Glyph name="menu" />
              </button>
              <Modal
                open={navOpen}
                title={LL.MAIN_MENU()}
                onClose={() => setNavOpen(false)}
              >
                <nav className={styles.list}>
                  {links}
                  <button onClick={() => setNavOpen(false)}>
                    {LL.CANCEL()}
                  </button>
                </nav>
              </Modal>
            </>
          ) : (
            <nav>{links}</nav>
          )}
          <div className={styles.actions}>
            {(!useMobilePlayground || currentView !== "browse") && (
              <button
                title={LL.PROJECT_BROWSER()}
                aria-label={LL.PROJECT_BROWSER()}
                onClick={handleOpenProjectBrowser}
              >
                <Glyph name="folder" />
                {isPlayground && !compact && LL.PROJECT_BROWSER()}
              </button>
            )}
            {(useMobilePlayground && !hasMounted) ||
            session.status === "loading" ? (
              <span className={styles.pending} />
            ) : (
              <>
                {session.status === "unauthenticated" && (
                  <button onClick={handleSignIn}>{LL.SIGN_IN()}</button>
                )}
                <button
                  title={LL.OPEN_OPTIONS()}
                  aria-label={LL.OPEN_OPTIONS()}
                  aria-haspopup="dialog"
                  onClick={() => setIsSidePanelOpen(true)}
                >
                  {session.data ? (
                    <AccountPhoto
                      key={session.data.user.id}
                      stored={session.data.user.bucketImage}
                      provider={session.data.user.image}
                      name={session.data.user.name}
                    />
                  ) : (
                    <Glyph name="adjust" />
                  )}
                </button>
              </>
            )}
          </div>
        </div>
      </header>
    </>
  );
};
