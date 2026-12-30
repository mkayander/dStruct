"use client";

import { type KeyboardEvent, useLayoutEffect, useRef, useState } from "react";

import { selectCallstackIsReady } from "#/features/callstack/model/callstackSlice";
import { VIEW_LABEL_KEYS } from "#/features/playground/constants/playgroundViewLabels";
import { useMobilePlaygroundView } from "#/features/playground/hooks/useMobilePlaygroundView";
import { PLAYGROUND_VIEWS } from "#/features/playground/model/playgroundView";
import { useI18nContext } from "#/shared/hooks/useI18nContext";
import { useAppSelector } from "#/store/hooks";

import styles from "./MobilePhaseNavBar.module.css";

export const MOBILE_PHASE_NAV_HEIGHT = 44;

function moveFocus(event: KeyboardEvent<HTMLDivElement>) {
  const { currentTarget, key } = event;
  if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(key)) return;
  const tabs = Array.from(
    currentTarget.querySelectorAll<HTMLButtonElement>("button:enabled"),
  );
  const index = tabs.findIndex((tab) => tab === event.target);
  if (index < 0) return;
  event.preventDefault();
  const rtl = getComputedStyle(currentTarget).direction === "rtl";
  const delta = (key === "ArrowRight") !== rtl ? 1 : -1;
  const next =
    key === "Home"
      ? 0
      : key === "End"
        ? tabs.length - 1
        : (index + delta + tabs.length) % tabs.length;
  tabs[next]?.focus();
}

const icons = {
  browse: "M4 4h6v6H4z M14 4h6v6h-6z M4 14h6v6H4z M14 14h6v6h-6z",
  code: "M7 7l-5 5 5 5 M17 7l5 5-5 5 M14 4l-4 16",
  results: "M4 19V9 M12 19V4 M20 19v-6",
};

export function MobilePhaseNavBar({
  hasPreview = false,
}: {
  hasPreview?: boolean;
}) {
  const { LL } = useI18nContext();
  const { currentView, hasProjectSlug, goToBrowse, goToCode, goToResults } =
    useMobilePlaygroundView();
  const hasResults = useAppSelector(selectCallstackIsReady);
  const available = {
    browse: true,
    code: hasProjectSlug,
    results: hasResults || (hasProjectSlug && hasPreview),
  };
  const [keyboardView, setKeyboardView] = useState<typeof currentView | null>(
    null,
  );
  const entry =
    keyboardView && available[keyboardView]
      ? keyboardView
      : available[currentView]
        ? currentView
        : "browse";
  const actions = { browse: goToBrowse, code: goToCode, results: goToResults };
  const focused = useRef<HTMLButtonElement | null>(null);

  // A run or project change can disable a focused tab. Leave editor focus alone.
  useLayoutEffect(() => {
    const tab = focused.current;
    if (
      tab?.disabled &&
      (document.activeElement === tab ||
        document.activeElement === document.body)
    ) {
      tab.parentElement
        ?.querySelector<HTMLButtonElement>('button[tabindex="0"]')
        ?.focus();
    }
  }, [hasResults, hasProjectSlug, entry]);

  return (
    <nav className={styles.bar}>
      <div role="tablist" aria-label={LL.PLAYGROUND()} onKeyDown={moveFocus}>
        {PLAYGROUND_VIEWS.map((view) => (
          <button
            key={view}
            id={view + "-tab"}
            type="button"
            role="tab"
            aria-controls={view + "-view"}
            aria-selected={currentView === view}
            disabled={!available[view]}
            tabIndex={view === entry ? 0 : -1}
            onFocus={(event) => {
              focused.current = event.currentTarget;
              setKeyboardView(view);
            }}
            onBlur={(event) => {
              if (!event.currentTarget.disabled) focused.current = null;
              setKeyboardView(null);
            }}
            onClick={() => {
              if (view !== currentView) actions[view]();
            }}
          >
            <span>
              <svg
                width="16"
                height="16"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d={icons[view]} />
              </svg>
              {LL[VIEW_LABEL_KEYS[view]]()}
            </span>
          </button>
        ))}
      </div>
    </nav>
  );
}
