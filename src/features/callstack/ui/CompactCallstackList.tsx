import React, { useEffect, useMemo, useRef } from "react";

import { selectCallstack } from "#/features/callstack/model/callstackSlice";
import {
  getPlaybackStepGroups,
  getPlaybackStepIndex,
} from "#/features/treeViewer/lib";
import { useAppSelector } from "#/store/hooks";

import {
  CallstackArgumentsValue,
  CallstackNodeBadge,
} from "./CallstackFrameContent";
import styles from "./frames.module.css";

type CompactCallstackListProps = {
  height?: number | string;
};

const COMPACT_CALLSTACK_ROW_HEIGHT = 58;

export const CompactCallstackList: React.FC<CompactCallstackListProps> = ({
  height = 262,
}) => {
  const callstack = useAppSelector(selectCallstack);
  const runtimeErrorMessage = callstack.error?.message ?? null;
  const containerRef = useRef<HTMLDivElement | null>(null);
  const rowRefs = useRef<Record<string, HTMLElement | null>>({});
  const playbackStepGroups = useMemo(
    () =>
      getPlaybackStepGroups(callstack.frames, { forCallstackDisplay: true }),
    [callstack.frames],
  );
  const activePlaybackStepIndex = useMemo(
    () => getPlaybackStepIndex(playbackStepGroups, callstack.frameIndex),
    [callstack.frameIndex, playbackStepGroups],
  );

  // Follow the current grouped action without scrolling the surrounding page.
  useEffect(() => {
    if (activePlaybackStepIndex < 0) {
      return;
    }

    const activeGroup = playbackStepGroups[activePlaybackStepIndex];
    if (!activeGroup) return;

    const container = containerRef.current;
    const activeRow = rowRefs.current[activeGroup.key];

    if (!container || !activeRow) return;

    const targetScrollTop =
      activeRow.offsetTop -
      (container.clientHeight - activeRow.offsetHeight) / 2;
    const maxScrollTop = Math.max(
      0,
      container.scrollHeight - container.clientHeight,
    );
    const nextScrollTop = Math.min(Math.max(targetScrollTop, 0), maxScrollTop);

    container.scrollTo({
      top: nextScrollTop,
      behavior: "auto",
    });
  }, [activePlaybackStepIndex, playbackStepGroups]);

  if (!callstack.isReady || playbackStepGroups.length === 0) {
    return (
      <div
        className={styles.empty}
        style={{ height }}
        role={runtimeErrorMessage ? "alert" : undefined}
      >
        {runtimeErrorMessage
          ? `Preview runtime failed: ${runtimeErrorMessage}`
          : "Runtime actions will appear here once the preview is ready."}
      </div>
    );
  }
  return (
    <div ref={containerRef} style={{ height }} className={styles.list}>
      {" "}
      {playbackStepGroups.map((group, index) => {
        const isActive = index === activePlaybackStepIndex;
        const isPast =
          activePlaybackStepIndex >= 0 && group.endIndex < callstack.frameIndex;
        const frame = group.primaryFrame;
        const isSwapGroup = group.kind === "swap";

        return (
          <div
            key={group.key}
            ref={(node) => {
              rowRefs.current[group.key] = node;
            }}
          >
            <div
              className={styles.row}
              style={{ minHeight: COMPACT_CALLSTACK_ROW_HEIGHT }}
              data-frame={isActive ? "active" : isPast ? "past" : undefined}
            >
              <div>
                {"treeName" in frame && "nodeId" in frame ? (
                  <CallstackNodeBadge
                    treeName={frame.treeName}
                    id={frame.nodeId}
                    size={24}
                    showTooltip={false}
                  />
                ) : null}
              </div>
              <div>
                <strong>
                  {String(index + 1).padStart(2, "0")}{" "}
                  {isSwapGroup ? "swapChildren" : frame.name}
                </strong>
                <div>
                  {isSwapGroup ? (
                    <div className={styles.swap}>
                      <span>L:</span>
                      <CallstackArgumentsValue
                        frame={group.primaryFrame}
                        showTooltip={false}
                      />
                      <span>R:</span>
                      <CallstackArgumentsValue
                        frame={group.partnerFrame}
                        showTooltip={false}
                      />
                    </div>
                  ) : "args" in frame ? (
                    <CallstackArgumentsValue
                      frame={frame}
                      showTooltip={false}
                    />
                  ) : (
                    "\u00A0"
                  )}
                </div>
              </div>
            </div>
          </div>
        );
      })}
    </div>
  );
};
