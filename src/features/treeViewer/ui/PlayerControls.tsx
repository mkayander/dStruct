import FirstPage from "@mui/icons-material/FirstPage";
import LastPage from "@mui/icons-material/LastPage";
import Pause from "@mui/icons-material/Pause";
import PlayArrow from "@mui/icons-material/PlayArrow";
import Replay from "@mui/icons-material/Replay";
import Speed from "@mui/icons-material/Speed";
import {
  Box,
  Grid,
  IconButton,
  Input,
  Slider,
  Stack,
  Typography,
  useMediaQuery,
  useTheme,
} from "@mui/material";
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
import { iconButtonHoverSx } from "#/shared/ui/styles/iconButtonHoverStyles";
import { useAppDispatch, useAppSelector } from "#/store/hooks";

import {
  getPlaybackStepGroups,
  getPlaybackStepIndex,
} from "../lib/playbackBatching";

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
  const theme = useTheme();
  const compact = useMediaQuery("(max-height:540px)");
  const callstackLength = useAppSelector(selectCallstackLength);
  const dispatch = useAppDispatch();
  const frames = useAppSelector(callstackSelectors.selectAll);
  const position = useAppSelector(selectCallstackFrameIndex);
  const groups = useMemo(() => getPlaybackStepGroups(frames), [frames]);
  const step = getPlaybackStepIndex(groups, position) + 1;
  const isPlaying = useAppSelector(selectCallstackIsPlaying);
  const isRootFrame = useAppSelector(selectIsRootFrame);
  const isLastFrame = useAppSelector(selectIsLastFrame);

  const handleSliderChange = (_: Event, newValue: number | number[]) => {
    setSliderValue(newValue as number);
  };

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

  const canReplay = Boolean(callstackLength && !isPlaying && isLastFrame);

  return (
    <Stack
      direction="row"
      spacing={1}
      onMouseDown={(event: React.MouseEvent) => event.stopPropagation()}
      sx={{
        py: 1,
        px: compact ? 1 : 2,
        alignItems: "center",
        justifyContent: "flex-end",
      }}
    >
      <Box
        sx={{
          flex: 1,
          minWidth: 0,
          display: compact ? "flex" : "block",
          alignItems: "center",
          gap: 1,
        }}
      >
        {groups.length > 0 && (
          <input
            type="range"
            aria-label={LL.REPLAY_SEEK()}
            min={0}
            max={groups.length}
            value={step}
            disabled={disabled}
            style={{
              width: "100%",
              height: compact ? 36 : 20,
              minWidth: 0,
              margin: 0,
              accentColor: theme.palette.primary.main,
              display: "block",
            }}
            onChange={(event) => {
              recordJourney("inspect");
              const group = groups[Number(event.target.value) - 1];
              dispatch(callstackSlice.actions.setIsPlaying(false));
              dispatch(
                callstackSlice.actions.setFrameIndex(group?.endIndex ?? -1),
              );
            }}
          />
        )}
        <Typography
          sx={{ display: compact ? "none" : "block" }}
          id="input-slider"
          variant="caption"
          gutterBottom
        >
          {LL.PLAYBACK_INTERVAL()}
        </Typography>
        <Grid
          container
          spacing={2}
          sx={{
            alignItems: "center",
          }}
        >
          <Grid sx={{ display: compact ? "none" : "block" }}>
            <Speed />
          </Grid>
          <Grid size="grow" sx={{ display: compact ? "none" : "block" }}>
            <Slider
              disabled={disabled}
              value={sliderValue}
              min={1}
              max={700}
              onChange={handleSliderChange}
              aria-labelledby="input-slider"
            />
          </Grid>
          <Grid>
            <Input
              disabled={disabled}
              value={sliderValue}
              size="small"
              onChange={handleInputChange}
              onBlur={handleBlur}
              renderSuffix={() => (
                <Typography variant="caption">{LL.MS()}</Typography>
              )}
              inputProps={{
                step: 5,
                min: 1,
                max: 700,
                type: "number",
                "aria-labelledby": "input-slider",
              }}
              sx={{ width: "64px" }}
            />
          </Grid>
        </Grid>
      </Box>
      <Stack
        direction="row"
        spacing={0.5}
        sx={{
          position: "relative",
          alignItems: "center",
        }}
      >
        <IconButton
          title="Step back"
          disabled={disabled || !callstackLength || isRootFrame}
          onClick={handleStepBack}
          sx={iconButtonHoverSx(theme)}
        >
          <FirstPage />
        </IconButton>
        <Box
          sx={{
            position: "absolute",
            bottom: -1,
            left: "47%",
            transform: "translate(-50%, 50%)",
          }}
        >
          <FrameIndexLabel />
        </Box>
        <IconButton
          title={canReplay ? "Replay" : isPlaying ? "Pause" : "Play"}
          disabled={!callstackLength}
          onClick={canReplay ? handleReplay : handlePlay}
          sx={iconButtonHoverSx(theme)}
        >
          {canReplay ? <Replay /> : isPlaying ? <Pause /> : <PlayArrow />}
        </IconButton>
        <IconButton
          title="Step forward"
          disabled={disabled || !callstackLength || isLastFrame}
          onClick={handleStepForward}
          sx={iconButtonHoverSx(theme)}
        >
          <LastPage />
        </IconButton>
      </Stack>
    </Stack>
  );
};
