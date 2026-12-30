import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import React, { useRef, useState } from "react";

import { hasGraphArgumentsSelector } from "#/entities/dataStructures/node/model/nodeSlice";
import { selectCallstackIsReady } from "#/features/callstack/model/callstackSlice";
import { usePlaygroundMobileLayout } from "#/features/playground/hooks/usePlaygroundMobileLayout";
import liveStyles from "#/features/studio/live.module.css";
import {
  editorSlice,
  selectIsEditingNodes,
} from "#/features/treeViewer/model/editorSlice";
import { PlayerControls } from "#/features/treeViewer/ui/PlayerControls";
import { TreeViewer } from "#/features/treeViewer/ui/TreeViewer";
import { useI18nContext, useSearchParam } from "#/shared/hooks";
import { LoadingSkeletonOverlay } from "#/shared/ui/atoms/LoadingSkeletonOverlay";
import { Control, Glyph } from "#/shared/ui/studio/Controls";
import ui from "#/shared/ui/studio/controls.module.css";
import { PanelWrapper } from "#/shared/ui/templates/PanelWrapper";
import { PannableViewer } from "#/shared/ui/templates/PannableViewer";
import { useAppDispatch, useAppSelector } from "#/store/hooks";

import {
  useArgumentsNodeData,
  usePlayerControls,
  useViewerPan,
  type ViewerPanHandle,
} from "../hooks";
import { resetStructuresState } from "../lib";
import styles from "./viewer.module.css";

// Keep the charting library out of the default Structure Viewer tab.
const BenchmarkView = dynamic(() =>
  import("#/features/benchmark/ui/BenchmarkView").then(
    (module) => module.BenchmarkView,
  ),
);
const LiveStructure = dynamic(() =>
  import("#/features/studio/LiveStructure").then(
    (module) => module.LiveStructure,
  ),
);
const ExamplePreview = dynamic(() =>
  import("#/features/studio/ExamplePreview").then(
    (module) => module.ExamplePreview,
  ),
);

type ZoomControlsProps = {
  viewerPanRef: React.RefObject<ViewerPanHandle | null>;
  isViewAtDefault: boolean;
};

const ZoomControls: React.FC<ZoomControlsProps> = ({
  viewerPanRef,
  isViewAtDefault,
}) => {
  return (
    <div className={styles.zoom}>
      <Control title="Zoom in" onClick={() => viewerPanRef.current?.zoomIn()}>
        <Glyph name="plus" />
      </Control>
      <Control title="Zoom out" onClick={() => viewerPanRef.current?.zoomOut()}>
        <Glyph name="minus" />
      </Control>
      <Control
        title="Reset view (pan and zoom)"
        onClick={() => viewerPanRef.current?.resetView()}
        disabled={isViewAtDefault}
      >
        <Glyph name="reset" />
      </Control>
    </div>
  );
};
type ControlsOverlayProps = {
  sliderValue: number;
  setSliderValue: (value: number) => void;
  handlePlay: () => void;
  handleReplay: () => void;
  handleStepBack: () => void;
  handleStepForward: () => void;
  viewerPanRef: React.RefObject<ViewerPanHandle | null>;
  isViewAtDefault: boolean;
};

const ControlsOverlay: React.FC<ControlsOverlayProps> = ({
  sliderValue,
  setSliderValue,
  handlePlay,
  handleReplay,
  handleStepBack,
  handleStepForward,
  viewerPanRef,
  isViewAtDefault,
}) => {
  const dispatch = useAppDispatch();
  const isEditingNodes = useAppSelector(selectIsEditingNodes);
  const { LL } = useI18nContext();
  const hasGraphArguments = useAppSelector(hasGraphArgumentsSelector);

  const { saveGraphNodePositions, clearGraphNodePositions } =
    useArgumentsNodeData();

  const handleEditButtonClick = () => {
    if (!isEditingNodes) {
      resetStructuresState(dispatch, false, true);
    } else {
      saveGraphNodePositions();
    }
    dispatch(editorSlice.actions.setIsEditing(!isEditingNodes));
  };

  return (
    <>
      <ZoomControls
        viewerPanRef={viewerPanRef}
        isViewAtDefault={isViewAtDefault}
      />
      {hasGraphArguments && (
        <div className={styles.edit}>
          <Control
            title={
              isEditingNodes
                ? LL.GRAPH_POSITION_SAVE()
                : LL.GRAPH_POSITION_EDIT()
            }
            aria-pressed={isEditingNodes}
            onClick={handleEditButtonClick}
          >
            {isEditingNodes
              ? LL.GRAPH_POSITION_SAVE()
              : LL.GRAPH_POSITION_EDIT()}
          </Control>
          {isEditingNodes && (
            <Control
              title={LL.GRAPH_RECALCULATE()}

              onClick={clearGraphNodePositions}
            >
              {LL.GRAPH_RECALCULATE()}
            </Control>
          )}
        </div>
      )}
      <PlayerControls
        disabled={isEditingNodes}
        sliderValue={sliderValue}
        setSliderValue={setSliderValue}
        handlePlay={handlePlay}
        handleReplay={handleReplay}
        handleStepBack={handleStepBack}
        handleStepForward={handleStepForward}
      />
    </>
  );
};

type TabName = "structure" | "benchmark";
const TabNames = new Set<TabName>(["structure", "benchmark"]);
const isValidTabName = (name: unknown): name is TabName =>
  TabNames.has(name as TabName);

export type TreeViewPanelProps = {
  /** Optional actions to render in the tab header (e.g. output panel collapse on mobile) */
  trailingHeaderActions?: React.ReactNode;
  /** From SplitPanelsLayout - panel vertical size (unused, for type compatibility) */
  verticalSize?: number;
};

export const TreeViewPanel: React.FC<TreeViewPanelProps> = ({
  trailingHeaderActions,
  verticalSize: _verticalSize,
}) => {
  const { LL } = useI18nContext();

  const mobile = usePlaygroundMobileLayout();
  const [tabValue, setTabValue] = useSearchParam<TabName>("mode", {
    defaultValue: "structure",
    validate: isValidTabName,
  });
  const [sliderValue, setSliderValue] = useState(100);

  const isEditingNodes = useAppSelector(selectIsEditingNodes);
  const showExample = useSearchParams().has("demo");
  const isCallstackReady = useAppSelector(selectCallstackIsReady);

  const viewerPanRef = useRef<ViewerPanHandle>(null);
  const {
    handlePanStart,
    handlePanEnd,
    handleMouseMove,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    viewerRef,
    transformRef,
    isViewAtDefault,
  } = useViewerPan({ ref: viewerPanRef });

  const {
    handleKeyDown,
    handlePlay,
    handleReplay,
    handleReset,
    handleStepBack,
    handleStepForward,
  } = usePlayerControls();

  const isReady = isCallstackReady && !isEditingNodes;

  const liveView =
    !isEditingNodes && tabValue === "structure" ? <LiveStructure /> : null;
  const overlay = (
    <ControlsOverlay
      sliderValue={sliderValue}
      setSliderValue={setSliderValue}
      handlePlay={handlePlay}
      handleReplay={handleReplay}
      handleStepBack={handleStepBack}
      handleStepForward={handleStepForward}
      viewerPanRef={viewerPanRef}
      isViewAtDefault={isViewAtDefault}
    />
  );

  return (
    <PanelWrapper
      className={ui.theme + " " + styles.viewer}
      onKeyDown={handleKeyDown}
    >
      <LoadingSkeletonOverlay />
      {!mobile && (
        <div className={styles.nav}>
          <div role="group" aria-label={LL.PANEL_TABS()}>
            <Control
              aria-pressed={tabValue === "structure"}
              onClick={() => setTabValue("structure")}
            >
              Structure Viewer
            </Control>
            <Control
              aria-pressed={tabValue === "benchmark"}
              onClick={() => setTabValue("benchmark")}
            >
              Benchmark
            </Control>
          </div>
          {trailingHeaderActions}
          {tabValue === "structure" && isReady && (
            <Control title={LL.RESET_DATA_STRUCTURES()} onClick={handleReset}>
              {LL.RESET()}
            </Control>
          )}
        </div>
      )}
      <div className={styles.stage} hidden={tabValue !== "structure"}>
        {overlay}
        {showExample ? <ExamplePreview>{liveView}</ExamplePreview> : liveView}
        <div className={styles.canvas}>
          <div
            ref={viewerRef}
            className={liveStyles.flatViewer}
            style={{
              height: "100%",
              width: "100%",
              touchAction: "none",
              cursor: "grab",
            }}
            onMouseDown={(ev: React.MouseEvent) => {
              if (ev.button === 0) {
                handlePanStart(ev);
              }
            }}
            onMouseUp={handlePanEnd}
            onMouseMove={handleMouseMove}
            onMouseLeave={handlePanEnd}
            onTouchStart={handleTouchStart}
            onTouchMove={handleTouchMove}
            onTouchEnd={handleTouchEnd}
          >
            <PannableViewer transformRef={transformRef}>
              <TreeViewer playbackInterval={sliderValue} />
            </PannableViewer>
          </div>
        </div>
      </div>
      {tabValue === "benchmark" && (
        <div className={styles.benchmark}>
          <BenchmarkView />
        </div>
      )}
    </PanelWrapper>
  );
};
