import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { Provider } from "react-redux";

import {
  callstackSlice,
  selectCallstack,
  selectCallstackFrameIndex,
  selectCallstackIsPlaying,
  selectCallstackIsReady,
  selectCallstackLength,
  selectIsLastFrame,
  selectIsRootFrame,
} from "#/features/callstack/model/callstackSlice";
import { CompactCallstackList } from "#/features/callstack/ui/CompactCallstackList";
import { useLandingHeroPreviewLayoutTransitions } from "#/features/homePage/hooks/useLandingHeroPreviewLayoutTransitions";
import { useLandingHeroPreviewPlaybackGate } from "#/features/homePage/hooks/useLandingHeroPreviewPlaybackGate";
import {
  createLandingHeroPreviewStore,
  type LandingHeroPreviewStore,
} from "#/features/homePage/model/landingHeroPreviewStore";
import { usePlayerControls } from "#/features/treeViewer/hooks";
import {
  getPlaybackStepGroups,
  getPlaybackStepIndex,
} from "#/features/treeViewer/lib";
import { TreeViewer } from "#/features/treeViewer/ui/TreeViewer";
import type { TranslationFunctions } from "#/i18n/i18n-types";
import { Control, Glyph } from "#/shared/ui/studio/Controls";
import { useAppDispatch, useAppSelector } from "#/store/hooks";

import styles from "./legacy.module.css";

type HomeLandingHeroPreviewRuntimeProps = {
  LL: TranslationFunctions;
  pageScrollViewport: HTMLDivElement | null;
};

const PLAYBACK_INTERVAL_MS = 600;
const REPLAY_RESET_PAUSE_MS = 220;

type LandingHeroPreviewRuntimeState =
  | {
      store: LandingHeroPreviewStore;
      errorMessage: null;
    }
  | {
      store: null;
      errorMessage: string;
    };

const getPreviewRuntimeErrorMessage = (error: unknown): string => {
  if (error instanceof Error && error.message) {
    return error.message;
  }

  return "";
};

const HomeLandingHeroPreviewRuntimeInner: React.FC<
  HomeLandingHeroPreviewRuntimeProps
> = ({ LL, pageScrollViewport }) => {
  const dispatch = useAppDispatch();
  const previewRootRef = useRef<HTMLDivElement>(null);
  const hasAutoStartedRef = useRef(false);
  const hasManualOverrideRef = useRef(false);
  const wasPlayingBeforeSuppressRef = useRef(false);
  const replayTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const replayRestartTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(
    null,
  );
  const { isPlaybackSuppressed } = useLandingHeroPreviewPlaybackGate({
    previewRootRef,
    pageScrollViewport,
  });
  useLandingHeroPreviewLayoutTransitions();
  const {
    handleReset,
    handlePlay,
    handleReplay,
    handleStepBack,
    handleStepForward,
  } = usePlayerControls();

  const isReady = useAppSelector(selectCallstackIsReady);
  const callstack = useAppSelector(selectCallstack);
  const isPlaying = useAppSelector(selectCallstackIsPlaying);
  const frameIndex = useAppSelector(selectCallstackFrameIndex);
  const callstackLength = useAppSelector(selectCallstackLength);
  const isLastFrame = useAppSelector(selectIsLastFrame);
  const isRootFrame = useAppSelector(selectIsRootFrame);
  const playbackStepGroups = useMemo(
    () =>
      getPlaybackStepGroups(callstack.frames, { forCallstackDisplay: true }),
    [callstack.frames],
  );
  const activePlaybackStepIndex = useMemo(
    () => getPlaybackStepIndex(playbackStepGroups, frameIndex),
    [frameIndex, playbackStepGroups],
  );

  const clearReplayTimers = useCallback(() => {
    if (replayTimeoutRef.current !== null) {
      clearTimeout(replayTimeoutRef.current);
      replayTimeoutRef.current = null;
    }
    if (replayRestartTimeoutRef.current !== null) {
      clearTimeout(replayRestartTimeoutRef.current);
      replayRestartTimeoutRef.current = null;
    }
  }, []);

  // Auto-replay schedules a 900ms wait, then reset, then a short pause before setIsPlaying(true).
  // When reset runs, `isLastFrame` becomes false and this effect re-runs; its cleanup must not clear
  // the post-reset timeout or replay never resumes (playground-style reset sets isPlaying false).
  const clearAutoReplayEndDelayOnly = useCallback(() => {
    if (replayTimeoutRef.current !== null) {
      clearTimeout(replayTimeoutRef.current);
      replayTimeoutRef.current = null;
    }
  }, []);

  const stopAutoplay = () => {
    clearReplayTimers();
    hasManualOverrideRef.current = true;
    dispatch(callstackSlice.actions.setIsPlaying(false));
  };

  const handleManualStepBack = () => {
    stopAutoplay();
    handleStepBack();
  };

  const handleManualPlayToggle = () => {
    hasManualOverrideRef.current = true;
    handlePlay();
  };

  const handleManualReplay = () => {
    stopAutoplay();
    handleReplay();
  };

  const handleManualStepForward = () => {
    stopAutoplay();
    handleStepForward();
  };

  // Landing UX: pause autoplay during page scroll or when the preview leaves the viewport so playback
  // does not compete with scroll compositing; resume only if playback was active before suppression.
  useEffect(() => {
    if (!isPlaybackSuppressed) {
      if (
        wasPlayingBeforeSuppressRef.current &&
        !hasManualOverrideRef.current &&
        isReady &&
        !isLastFrame
      ) {
        dispatch(callstackSlice.actions.setIsPlaying(true));
      }
      wasPlayingBeforeSuppressRef.current = false;
      return;
    }

    if (isPlaying) {
      wasPlayingBeforeSuppressRef.current = true;
      dispatch(callstackSlice.actions.setIsPlaying(false));
    }
    clearReplayTimers();
  }, [
    clearReplayTimers,
    dispatch,
    isLastFrame,
    isPlaybackSuppressed,
    isPlaying,
    isReady,
  ]);

  useEffect(() => {
    if (
      !isReady ||
      callstackLength === 0 ||
      hasAutoStartedRef.current ||
      hasManualOverrideRef.current ||
      isPlaybackSuppressed
    ) {
      return;
    }

    hasAutoStartedRef.current = true;
    handlePlay();
  }, [callstackLength, handlePlay, isPlaybackSuppressed, isReady]);

  useEffect(() => {
    if (
      !isReady ||
      !hasAutoStartedRef.current ||
      hasManualOverrideRef.current ||
      isPlaybackSuppressed ||
      isPlaying ||
      !isLastFrame
    ) {
      return;
    }

    replayTimeoutRef.current = setTimeout(() => {
      replayTimeoutRef.current = null;
      handleReset();

      replayRestartTimeoutRef.current = setTimeout(() => {
        replayRestartTimeoutRef.current = null;
        if (!hasManualOverrideRef.current) {
          dispatch(callstackSlice.actions.setIsPlaying(true));
        }
      }, REPLAY_RESET_PAUSE_MS);
    }, 900);

    return clearAutoReplayEndDelayOnly;
  }, [
    clearAutoReplayEndDelayOnly,
    dispatch,
    handleReset,
    isLastFrame,
    isPlaybackSuppressed,
    isPlaying,
    isReady,
  ]);

  useEffect(
    () => () => {
      clearReplayTimers();
    },
    [clearReplayTimers],
  );

  return (
    <div ref={previewRootRef} className={styles.runtime}>
      <div className={styles.row}>
        <strong>{LL.HOME_PILLAR_REPLAY_TITLE()}</strong>
        <small>
          {LL.HOME_PREVIEW_STEP_PROGRESS({
            step: Math.max(activePlaybackStepIndex + 1, 0),
            total: playbackStepGroups.length || callstackLength,
          })}
        </small>
      </div>
      <div className={styles.tree}>
        <TreeViewer
          playbackInterval={PLAYBACK_INTERVAL_MS}
          binaryTreeAlign="center"
        />
      </div>
      <strong>{LL.CALLSTACK()}</strong>
      <CompactCallstackList height={262} />
      <div className={styles.row}>
        {" "}
        <Control
          onClick={handleManualStepBack}
          disabled={!isReady || isRootFrame}
          aria-label={LL.HOME_PREVIEW_STEP_BACK()}
          title={LL.HOME_PREVIEW_STEP_BACK()}
        >
          <Glyph name="back" />
        </Control>
        <Control
          onClick={
            isLastFrame && !isPlaying
              ? handleManualReplay
              : handleManualPlayToggle
          }
          disabled={!callstackLength}
          aria-label={
            isLastFrame && !isPlaying
              ? LL.REPLAY()
              : isPlaying
                ? LL.HOME_LANDING_PREVIEW_PAUSE()
                : LL.HOME_LANDING_PREVIEW_PLAY()
          }
          title={
            isLastFrame && !isPlaying
              ? LL.REPLAY()
              : isPlaying
                ? LL.HOME_LANDING_PREVIEW_PAUSE()
                : LL.HOME_LANDING_PREVIEW_PLAY()
          }
        >
          {isLastFrame && !isPlaying ? (
            <Glyph name="reset" />
          ) : isPlaying ? (
            <Glyph name="pause" />
          ) : (
            <Glyph name="play" />
          )}
        </Control>
        <Control
          onClick={handleManualStepForward}
          disabled={!isReady || isLastFrame}
          aria-label={LL.HOME_PREVIEW_STEP_FORWARD()}
          title={LL.HOME_PREVIEW_STEP_FORWARD()}
        >
          <Glyph name="next" />
        </Control>
      </div>
      <small>{LL.HOME_PILLAR_VIS_BODY()}</small>
    </div>
  );
};
export const HomeLandingHeroPreviewRuntime: React.FC<
  HomeLandingHeroPreviewRuntimeProps
> = ({ LL, pageScrollViewport }) => {
  const [runtimeState] = useState<LandingHeroPreviewRuntimeState>(() => {
    try {
      return {
        store: createLandingHeroPreviewStore(),
        errorMessage: null,
      };
    } catch (error) {
      return {
        store: null,
        errorMessage: getPreviewRuntimeErrorMessage(error),
      };
    }
  });

  if (!runtimeState.store) {
    return (
      <div role="alert">
        <p>{LL.HOME_LANDING_PREVIEW_LOAD_FAILED()}</p>
        <p>
          {runtimeState.errorMessage ||
            LL.HOME_LANDING_PREVIEW_ERROR_UNEXPECTED()}
        </p>
      </div>
    );
  }

  return (
    <Provider store={runtimeState.store}>
      <HomeLandingHeroPreviewRuntimeInner
        LL={LL}
        pageScrollViewport={pageScrollViewport}
      />
    </Provider>
  );
};
