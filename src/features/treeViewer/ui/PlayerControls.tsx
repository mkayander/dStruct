import { useMemo } from "react";

import {
  callstackSelectors,
  callstackSlice,
  selectCallstackFrameIndex,
  selectCallstackIsPlaying,
  selectCallstackLength,
  selectIsLastFrame,
  selectIsRootFrame,
} from "#/features/callstack/model/callstackSlice";
import { recordJourney } from "#/features/cookieConsent/lib/journey";
import { useI18nContext } from "#/shared/hooks";
import { FrameIndexLabel } from "#/shared/ui/atoms/FrameIndexLabel";
import { Control, Glyph } from "#/shared/ui/studio/Controls";
import { useAppDispatch, useAppSelector } from "#/store/hooks";

import {
  getPlaybackStepGroups,
  getPlaybackStepIndex,
} from "../lib/playbackBatching";
import styles from "./viewer.module.css";

export type PlayerControlsProps = {
  disabled?: boolean;
  sliderValue: number;
  setSliderValue: (value: number) => void;
  handleStepBack: () => void;
  handlePlay: () => void;
  handleReplay: () => void;
  handleStepForward: () => void;
};

export const PlayerControls: React.FC<PlayerControlsProps> = ({
  disabled,
  sliderValue,
  setSliderValue,
  handleStepBack,
  handlePlay,
  handleReplay,
  handleStepForward,
}) => {
  const { LL } = useI18nContext();
  const callstackLength = useAppSelector(selectCallstackLength);
  const dispatch = useAppDispatch();
  const frames = useAppSelector(callstackSelectors.selectAll);
  const position = useAppSelector(selectCallstackFrameIndex);
  const groups = useMemo(() => getPlaybackStepGroups(frames), [frames]);
  const step = getPlaybackStepIndex(groups, position) + 1;
  const isPlaying = useAppSelector(selectCallstackIsPlaying);
  const isRootFrame = useAppSelector(selectIsRootFrame);
  const isLastFrame = useAppSelector(selectIsLastFrame);

  const handleInputChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const parsed = Number(event.target.value);
    if (!Number.isFinite(parsed)) {
      return;
    }
    setSliderValue(parsed);
  };

  const handleBlur = () => {
    const clamped = Math.min(700, Math.max(1, sliderValue));
    if (sliderValue !== clamped) {
      setSliderValue(clamped);
    }
  };

  const pauseSeek = () => {
    if (isPlaying) dispatch(callstackSlice.actions.setIsPlaying(false));
  };

  const canReplay = Boolean(callstackLength && !isPlaying && isLastFrame);

  return (
    <div
      className={styles.playback}
      onMouseDown={(event) => event.stopPropagation()}
    >
      <div className={styles.track}>
        {groups.length > 0 && (
          <input
            type="range"
            aria-label={LL.REPLAY_SEEK()}
            min={0}
            max={groups.length}
            value={step}
            disabled={disabled}
            className={styles.seek}
            onPointerDown={pauseSeek}
            onKeyDown={(event) => {
              // Native ranges emit no change for a seek to the current endpoint.
              if (
                [
                  "Home",
                  "End",
                  "ArrowLeft",
                  "ArrowRight",
                  "ArrowUp",
                  "ArrowDown",
                  "PageUp",
                  "PageDown",
                ].includes(event.key)
              )
                pauseSeek();
            }}
            onChange={(event) => {
              recordJourney("inspect");
              const group = groups[Number(event.target.value) - 1];
              pauseSeek();
              dispatch(
                callstackSlice.actions.setFrameIndex(group?.endIndex ?? -1),
              );
            }}
          />
        )}

        <FrameIndexLabel />
      </div>
      <Control
        title="Step back"
        disabled={disabled || !callstackLength || isRootFrame}
        onClick={handleStepBack}
      >
        <Glyph name="back" />
      </Control>
      <Control
        data-primary="true"
        title={canReplay ? "Replay" : isPlaying ? "Pause" : "Play"}
        disabled={disabled || !callstackLength}
        onClick={canReplay ? handleReplay : handlePlay}
      >
        <Glyph name={canReplay ? "reset" : isPlaying ? "pause" : "play"} />
      </Control>
      <Control
        title="Step forward"
        disabled={disabled || !callstackLength || isLastFrame}
        onClick={handleStepForward}
      >
        <Glyph name="next" />
      </Control>
      <div className={styles.interval}>
        <label>
          <span>{LL.PLAYBACK_INTERVAL()}</span>
          <input
            type="range"
            min={1}
            max={700}
            disabled={disabled}
            value={sliderValue}
            onChange={(event) => setSliderValue(event.target.valueAsNumber)}
          />
        </label>
        <input
          aria-label={LL.PLAYBACK_INTERVAL()}
          type="number"
          step={1}
          min={1}
          max={700}
          onBlur={handleBlur}
          value={sliderValue}
          disabled={disabled}
          onChange={handleInputChange}
        />
        {LL.MS()}
      </div>
    </div>
  );
};
