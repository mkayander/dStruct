import FilterCenterFocus from "@mui/icons-material/FilterCenterFocus";
import ZoomIn from "@mui/icons-material/ZoomIn";
import ZoomOut from "@mui/icons-material/ZoomOut";
import { TabContext, TabList } from "@mui/lab";
import {
  alpha,
  Box,
  Button,
  IconButton,
  Stack,
  Tab,
  useTheme,
} from "@mui/material";
import dynamic from "next/dynamic";
import { useSearchParams } from "next/navigation";
import React, { useRef, useState } from "react";

import { hasGraphArgumentsSelector } from "#/entities/dataStructures/node/model/nodeSlice";
import { selectCallstackIsReady } from "#/features/callstack/model/callstackSlice";
import liveStyles from "#/features/studio/live.module.css";
import {
  editorSlice,
  selectIsEditingNodes,
} from "#/features/treeViewer/model/editorSlice";
import { PlayerControls } from "#/features/treeViewer/ui/PlayerControls";
import { TreeViewer } from "#/features/treeViewer/ui/TreeViewer";
import { useI18nContext, useSearchParam } from "#/shared/hooks";
import { LoadingSkeletonOverlay } from "#/shared/ui/atoms/LoadingSkeletonOverlay";
import { glassOverlaySx } from "#/shared/ui/styles/glassOverlayStyles";
import { iconButtonHoverSx } from "#/shared/ui/styles/iconButtonHoverStyles";
import { PanelWrapper } from "#/shared/ui/templates/PanelWrapper";
import { PannableViewer } from "#/shared/ui/templates/PannableViewer";
import { StyledTabPanel } from "#/shared/ui/templates/StyledTabPanel";
import { TabListWrapper } from "#/shared/ui/templates/TabListWrapper";
import { useAppDispatch, useAppSelector } from "#/store/hooks";

import {
  useArgumentsNodeData,
  usePlayerControls,
  useViewerPan,
  type ViewerPanHandle,
} from "../hooks";
import { resetStructuresState } from "../lib";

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
  const theme = useTheme();

  return (
    <Box
      sx={{
        position: "absolute",
        right: 12,
        top: "50%",
        transform: "translateY(-50%)",
        zIndex: 60,
        display: "flex",
        flexDirection: "column",
        gap: 0.5,
        padding: 0.5,
        borderRadius: 2,
        ...glassOverlaySx(theme),
      }}
    >
      <IconButton
        title="Zoom in"
        onClick={() => viewerPanRef.current?.zoomIn()}
        size="small"
        sx={iconButtonHoverSx(theme)}
      >
        <ZoomIn fontSize="small" />
      </IconButton>
      <IconButton
        title="Zoom out"
        onClick={() => viewerPanRef.current?.zoomOut()}
        size="small"
        sx={iconButtonHoverSx(theme)}
      >
        <ZoomOut fontSize="small" />
      </IconButton>
      <Box
        sx={{
          height: 1,
          mx: 0.5,
          background: alpha(theme.palette.divider, 0.5),
        }}
      />
      <IconButton
        title="Reset view (pan and zoom)"
        onClick={() => viewerPanRef.current?.resetView()}
        disabled={isViewAtDefault}
        size="small"
        sx={iconButtonHoverSx(theme)}
      >
        <FilterCenterFocus fontSize="small" />
      </IconButton>
    </Box>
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
  const theme = useTheme();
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
        <Box
          sx={{
            position: "absolute",
            top: 62,
            right: 8,
            zIndex: 50,
          }}
        >
          <Stack
            sx={{
              gap: 1,
            }}
          >
            <Button
              title={
                isEditingNodes
                  ? LL.GRAPH_POSITION_SAVE()
                  : LL.GRAPH_POSITION_EDIT()
              }
              color={isEditingNodes ? "success" : "info"}
              onClick={handleEditButtonClick}
            >
              {isEditingNodes
                ? LL.GRAPH_POSITION_SAVE()
                : LL.GRAPH_POSITION_EDIT()}
            </Button>
            {isEditingNodes && (
              <Button
                title={LL.GRAPH_RECALCULATE()}
                color="warning"
                onClick={clearGraphNodePositions}
              >
                {LL.GRAPH_RECALCULATE()}
              </Button>
            )}
          </Stack>
        </Box>
      )}
      <Box
        sx={{
          position: "absolute",
          maxWidth: "94%",
          width: "400px",
          bottom: 0,
          left: "50%",
          transform: "translateX(-50%)",
          borderRadius: "12px 12px 0 0",
          zIndex: 70,
          ...glassOverlaySx(theme),
          borderBottom: "none",
        }}
      >
        <PlayerControls
          disabled={isEditingNodes}
          sliderValue={sliderValue}
          setSliderValue={setSliderValue}
          handlePlay={handlePlay}
          handleReplay={handleReplay}
          handleStepBack={handleStepBack}
          handleStepForward={handleStepForward}
        />
      </Box>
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

  const handleTabChange = (_: React.SyntheticEvent, newValue: string) => {
    setTabValue(newValue);
  };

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
      sx={{
        height: "100%",
      }}
      onKeyDown={handleKeyDown}
    >
      <LoadingSkeletonOverlay />
      <TabContext value={tabValue}>
        <TabListWrapper
          sx={{
            display: "none",

            xs: {
              display: "none",
            },
            md: {
              display: "flex",
            },
          }}
        >
          <TabList onChange={handleTabChange} aria-label={LL.PANEL_TABS()}>
            <Tab label={"Structure Viewer"} value="structure" />
            <Tab label={"Benchmark"} value="benchmark" />
          </TabList>
          <Stack
            direction="row"
            spacing={1}
            sx={{
              alignItems: "center",
            }}
          >
            {trailingHeaderActions}
            {tabValue === "structure" && (
              <Button
                title={LL.RESET_DATA_STRUCTURES()}
                disabled={!isReady}
                color="inherit"
                onClick={handleReset}
                sx={{ height: "100%" }}
              >
                {LL.RESET()}
              </Button>
            )}
          </Stack>
        </TabListWrapper>
        <StyledTabPanel
          value="structure"
          keepMounted
          sx={{
            position: "relative",
            height: "100%",
            p: 0,
            flexGrow: 1,
          }}
          overlay={
            <>
              {overlay}
              {showExample ? (
                <ExamplePreview>{liveView}</ExamplePreview>
              ) : (
                liveView
              )}
            </>
          }
        >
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
        </StyledTabPanel>
        <StyledTabPanel value="benchmark">
          <BenchmarkView />
        </StyledTabPanel>
      </TabContext>
    </PanelWrapper>
  );
};
