import React, { useEffect, useMemo, useRef } from "react";
import { TableVirtuoso, type TableVirtuosoHandle } from "react-virtuoso";

import {
  type CallFrame,
  selectCallstack,
} from "#/features/callstack/model/callstackSlice";
import { useI18nContext } from "#/shared/hooks";
import { useMobileLayout } from "#/shared/hooks/useMobileLayout";
import { useAppSelector } from "#/store/hooks";

import {
  CallstackArgumentsValue,
  CallstackNodeBadge,
} from "./CallstackFrameContent";
import styles from "./frames.module.css";

const BOTTOM_SPACER_HEIGHT = "calc(38px + env(safe-area-inset-bottom, 0px))";

/** Sentinel for the spacer row appended on mobile so last item can scroll above nav bar */
const SPACER_SENTINEL = Symbol("callstack-bottom-spacer");

type TableRowData = CallFrame | typeof SPACER_SENTINEL;

function isSpacerRow(frame: TableRowData): frame is typeof SPACER_SENTINEL {
  return frame === SPACER_SENTINEL;
}

export const CallstackTable: React.FC = () => {
  const { LL } = useI18nContext();

  const isMobile = useMobileLayout();
  const callstack = useAppSelector(selectCallstack);
  const virtuosoRef = useRef<TableVirtuosoHandle>(null);

  const startTimestamp = callstack.startTimestamp ?? 0;

  // Append spacer row on mobile so last frame can scroll above bottom nav bar
  const tableData = useMemo<TableRowData[]>(
    () =>
      isMobile ? [...callstack.frames, SPACER_SENTINEL] : callstack.frames,
    [callstack.frames, isMobile],
  );

  // Keep the active runtime operation centered as playback advances.
  useEffect(() => {
    const { frameIndex, frames } = callstack;
    if (frameIndex >= 0 && frameIndex < frames.length && virtuosoRef.current) {
      virtuosoRef.current.scrollToIndex({
        index: frameIndex,
        align: "center",
        behavior: "smooth",
      });
    }
  }, [callstack, callstack.frameIndex, callstack.frames.length]);

  if (!callstack.isReady) {
    return (
      <div className={styles.empty}>{LL.YOU_NEED_TO_RUN_THE_CODE_FIRST()}</div>
    );
  }

  return (
    <div className={styles.table}>
      <TableVirtuoso
        ref={virtuosoRef}
        style={{ height: "100%", width: "100%" }}
        data={tableData}
        fixedHeaderContent={() => (
          <tr>
            <th scope="col">{LL.NODE()}</th>
            <th scope="col">{LL.ACTION()}</th>
            <th scope="col">{LL.TIMESTAMP()}</th>
            <th scope="col">{LL.ARGUMENTS()}</th>
          </tr>
        )}
        itemContent={(index, frame) => {
          if (isSpacerRow(frame))
            return (
              <td
                colSpan={4}
                style={{ height: BOTTOM_SPACER_HEIGHT }}
                aria-hidden
              />
            );
          return (
            <>
              <th
                scope="row"
                data-frame={
                  index === callstack.frameIndex
                    ? "active"
                    : index < callstack.frameIndex
                      ? "past"
                      : undefined
                }
              >
                {"treeName" in frame && "nodeId" in frame && (
                  <CallstackNodeBadge
                    treeName={frame.treeName}
                    id={frame.nodeId}
                  />
                )}
              </th>
              <td>{frame.name}</td>
              <td>{`+${(frame.timestamp - startTimestamp).toFixed(2)} ms`}</td>
              <td>
                <CallstackArgumentsValue frame={frame} />
              </td>
            </>
          );
        }}
      />
    </div>
  );
};
