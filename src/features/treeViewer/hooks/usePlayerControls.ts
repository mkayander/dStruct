import { useCallback } from "react";

import {
  callstackSlice,
  selectCallstack,
  selectCallstackIsPlaying,
} from "#/features/callstack/model/callstackSlice";
import { recordJourney } from "#/features/cookieConsent/lib/journey";
import {
  editorSlice,
  selectIsEditingNodes,
} from "#/features/treeViewer/model/editorSlice";
import { useAppDispatch, useAppSelector, useAppStore } from "#/store/hooks";

import {
  getLastRenderableFrameIndex,
  getNextPlaybackFrameIndex,
  getPreviousPlaybackFrameIndex,
  resetStructuresState,
} from "../lib";

export const usePlayerControls = () => {
  const dispatch = useAppDispatch();
  const store = useAppStore();
  const isEditingNodes = useAppSelector(selectIsEditingNodes);

  const handleReset = useCallback(() => {
    resetStructuresState(dispatch, false);
  }, [dispatch]);

  const handleReplay = useCallback(() => {
    handleReset();
    dispatch(callstackSlice.actions.setFrameIndex(-1));
    dispatch(callstackSlice.actions.setIsPlaying(true));
  }, [dispatch, handleReset]);

  const handleStepBack = useCallback(() => {
    const callstack = selectCallstack(store.getState());
    const frameIndex = callstack.frameIndex;
    if (frameIndex === -1) return;
    recordJourney("inspect");

    dispatch(
      callstackSlice.actions.setFrameIndex(
        getPreviousPlaybackFrameIndex(callstack.frames, frameIndex),
      ),
    );
  }, [dispatch, store]);

  const handlePlay = useCallback(() => {
    const callstack = selectCallstack(store.getState());
    const isPlaying = selectCallstackIsPlaying(store.getState());
    const frameIndex = callstack.frameIndex;
    const lastRenderableFrameIndex = getLastRenderableFrameIndex(
      callstack.frames,
    );

    if (frameIndex >= lastRenderableFrameIndex) return;

    dispatch(callstackSlice.actions.setIsPlaying(!isPlaying));
  }, [dispatch, store]);

  const handleStepForward = useCallback(() => {
    const callstack = selectCallstack(store.getState());
    const frameIndex = callstack.frameIndex;
    const nextFrameIndex = getNextPlaybackFrameIndex(
      callstack.frames,
      frameIndex,
    );
    if (nextFrameIndex === -1) return;
    recordJourney("inspect");

    dispatch(callstackSlice.actions.setFrameIndex(nextFrameIndex));
  }, [dispatch, store]);

  const handleKeyDown: React.KeyboardEventHandler = useCallback(
    (event) => {
      if (isEditingNodes) {
        if (event.key === "Escape") {
          dispatch(editorSlice.actions.setIsEditing(false));
        }
        return;
      }

      if (
        event.target instanceof HTMLInputElement ||
        event.target instanceof HTMLTextAreaElement ||
        event.target instanceof HTMLSelectElement
      )
        return;
      if (event.key === "ArrowLeft") {
        handleStepBack();
      } else if (event.key === "ArrowRight") {
        handleStepForward();
      } else if (event.key === " ") {
        if (
          event.target instanceof HTMLInputElement ||
          event.target instanceof HTMLButtonElement
        )
          return;
        handlePlay();
      } else if (event.key === "r") {
        handleReplay();
      } else if (event.key === "Escape") {
        handleReset();
      }
    },
    [
      dispatch,
      handlePlay,
      handleReplay,
      handleReset,
      handleStepBack,
      handleStepForward,
      isEditingNodes,
    ],
  );

  return {
    handleReset,
    handleReplay,
    handleStepBack,
    handlePlay,
    handleStepForward,
    handleKeyDown,
  };
};
