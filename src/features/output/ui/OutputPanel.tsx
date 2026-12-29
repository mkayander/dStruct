import { TabContext, TabList } from "@mui/lab";
import {
  alpha,
  Box,
  FormControlLabel,
  Stack,
  Switch,
  Tab,
  Typography,
  useTheme,
} from "@mui/material";
import React, { useEffect, useState } from "react";

import {
  selectCallstackError,
  selectCallstackIsReady,
  selectCallstackResult,
  selectCallstackRuntime,
  selectConsoleLogs,
} from "#/features/callstack/model/callstackSlice";
import { CallstackTable } from "#/features/callstack/ui/CallstackTable";
import { matchesExpectedSequence } from "#/features/codeRunner/lib/checkResult";
import { recordJourney } from "#/features/cookieConsent/lib/journey";
import { lessonSlug } from "#/features/studio/lesson";
import { Lesson } from "#/features/studio/LessonPanel";
import { useI18nContext } from "#/shared/hooks";
import { LoadingSkeletonOverlay } from "#/shared/ui/atoms/LoadingSkeletonOverlay";
import { PanelWrapper } from "#/shared/ui/templates/PanelWrapper";
import { StyledTabPanel } from "#/shared/ui/templates/StyledTabPanel";
import { TabListWrapper } from "#/shared/ui/templates/TabListWrapper";
import { useAppSelector } from "#/store/hooks";

export const ConsoleOutput: React.FC = () => {
  const theme = useTheme();

  const { LL } = useI18nContext();

  const logs = useAppSelector(selectConsoleLogs);

  const [timestamps, setTimestamps] = useState(false);
  const [follow, setFollow] = useState(false);
  const start = useAppSelector((state) => state.callstack.startTimestamp);
  const index = useAppSelector((state) =>
    follow ? state.callstack.frameIndex : null,
  );
  if (!logs.length) return null;

  return (
    <Typography component="div" variant="caption">
      <Stack
        direction="row"
        sx={{ alignItems: "center", flexWrap: "wrap", columnGap: 2 }}
      >
        {LL.CONSOLE_OUTPUT()}
        <FormControlLabel
          control={
            <Switch
              size="small"
              checked={timestamps}
              onChange={(_, checked) => setTimestamps(checked)}
            />
          }
          label={LL.CONSOLE_TIMESTAMPS()}
          slotProps={{ typography: { variant: "caption" } }}
        />
        <FormControlLabel
          control={
            <Switch
              size="small"
              checked={follow}
              onChange={(_, checked) => setFollow(checked)}
            />
          }
          label={LL.CONSOLE_PLAYBACK()}
          slotProps={{ typography: { variant: "caption" } }}
        />
      </Stack>
      <Box
        component="div"
        sx={{
          backgroundColor: alpha(theme.palette.info.dark, 0.08),
          p: 1,
          borderRadius: 2,
          div: {
            whiteSpace: "pre-wrap",
          },
        }}
      >
        <Box sx={{ fontFamily: "monospace" }}>
          {logs.map(
            (log) =>
              (index === null || log.frameIndex <= index) && (
                <div key={log.id}>
                  {timestamps && start !== null && (
                    <Box
                      component="span"
                      sx={{ color: "text.secondary", mr: 1 }}
                    >
                      +{(log.timestamp - start).toFixed(2)} {LL.MS()}
                    </Box>
                  )}
                  {log.args.join(" ")}
                </div>
              ),
          )}
        </Box>
      </Box>
    </Typography>
  );
};

const ResultData: React.FC<{
  result: string | number | null;
}> = ({ result }) => {
  const theme = useTheme();

  const { LL } = useI18nContext();

  return (
    <Typography variant="caption">
      {LL.RETURNED()}:
      <Box
        component="div"
        sx={{
          backgroundColor: alpha(theme.palette.success.dark, 0.2),
          p: 1,
          borderRadius: 2,
        }}
      >
        <pre>{result}</pre>
      </Box>
    </Typography>
  );
};

export type OutputPanelProps = {
  /** Optional actions to render in the tab header (e.g. collapse toggle on mobile) */
  trailingHeaderActions?: React.ReactNode;
  /** From SplitPanelsLayout - panel vertical size (unused, for type compatibility) */
  verticalSize?: number;
  /** Controlled tab value ("1" = Output, "2" = Callstack) */
  value?: string;
  /** Called when tab changes (for controlled mode) */
  onTabChange?: (newValue: string) => void;
  /** When true, render only the tab bar (for collapsed state on mobile) */
  headerOnly?: boolean;
  /** When headerOnly, called when the tab bar is clicked (e.g. to expand on active tab click) */
  onTabBarClick?: () => void;
};

export const OutputPanel: React.FC<OutputPanelProps> = ({
  trailingHeaderActions,
  value: controlledValue,
  onTabChange,
  headerOnly = false,
  onTabBarClick,
}) => {
  const [internalValue, setInternalValue] = useState("1");
  const value = controlledValue ?? internalValue;

  const { LL } = useI18nContext();

  const handleChange = (_: React.SyntheticEvent, newValue: string) => {
    if (controlledValue === undefined) {
      setInternalValue(newValue);
    }
    onTabChange?.(newValue);
  };

  const isReady = useAppSelector(selectCallstackIsReady);
  const runtime = useAppSelector(selectCallstackRuntime);
  const result = useAppSelector(selectCallstackResult);
  const expected = useAppSelector((state) => state.callstack.expected);
  const benchmark = useAppSelector((state) => state.callstack.benchmarkResults);
  const checked = expected !== undefined && !benchmark;
  const checkedSlug = useAppSelector((state) => state.callstack.checkedSlug);
  const matches =
    checked && matchesExpectedSequence(String(result), expected, checkedSlug);
  const error = useAppSelector(selectCallstackError);

  // Count a committed result panel, without forwarding any of its content.
  useEffect(() => {
    if (headerOnly || benchmark || !isReady || value !== "1") return;
    recordJourney(
      "result",
      undefined,
      undefined,
      error
        ? "error"
        : !checked
          ? "unchecked"
          : matches
            ? "match"
            : "different",
    );
  }, [headerOnly, benchmark, isReady, value, error, checked, matches]);
  const tabBar = (
    <TabListWrapper
      sx={
        headerOnly
          ? {
              // Collapsed mobile row: shadow reads as a vertical hairline against the adjacent expand control.
              boxShadow: "none",
            }
          : undefined
      }
    >
      <TabList onChange={handleChange} aria-label={LL.PANEL_TABS()}>
        <Tab label={LL.OUTPUT()} value="1" />
        <Tab label={LL.CALLSTACK()} value="2" />
      </TabList>
      {!headerOnly && trailingHeaderActions && (
        <Stack
          direction="row"
          sx={{
            alignItems: "center",
          }}
        >
          {trailingHeaderActions}
        </Stack>
      )}
    </TabListWrapper>
  );

  if (headerOnly) {
    return (
      <Box
        sx={{ flexShrink: 0, cursor: onTabBarClick ? "pointer" : undefined }}
        onClick={onTabBarClick}
      >
        <TabContext value={value}>{tabBar}</TabContext>
      </Box>
    );
  }

  return (
    <PanelWrapper>
      <LoadingSkeletonOverlay />
      <TabContext value={value}>
        {tabBar}

        <StyledTabPanel value="1" style={{ height: "100%" }}>
          <Stack spacing={2}>
            {!isReady ? (
              <Box
                sx={{
                  display: "box",
                }}
              >
                <Typography variant="h5">{LL.NO_DATA()}</Typography>
                <Typography variant="caption">
                  {LL.YOU_NEED_TO_RUN_THE_CODE_FIRST()}
                </Typography>
              </Box>
            ) : error ? (
              <Box
                sx={{
                  display: "box",
                }}
              >
                <Typography variant="h5" color="error">
                  {error.name}: {error.message}
                </Typography>
                {error.stack && (
                  <Typography variant="caption" color="error">
                    {error.stack}
                  </Typography>
                )}
              </Box>
            ) : (
              <Stack spacing={1}>
                <Stack direction="row" spacing={1}>
                  <Typography
                    variant="h5"
                    sx={{
                      color: checked
                        ? matches
                          ? "success.main"
                          : "warning.main"
                        : "text.primary",
                    }}
                  >
                    {benchmark
                      ? LL.TIMING_ONLY()
                      : !checked
                        ? LL.RAN_UNCHECKED()
                        : matches
                          ? LL.RESULT_MATCH()
                          : LL.RESULT_DIFF()}
                  </Typography>
                  {typeof runtime === "number" && (
                    <Typography
                      variant="caption"
                      sx={{
                        color: "text.disabled",
                        mt: 1,
                      }}
                    >
                      {LL.RUNTIME()}: {runtime.toFixed(2)} {LL.MS()}
                    </Typography>
                  )}
                </Stack>
                {checked && !matches && (
                  <Typography component="div" color="warning.main">
                    {LL.EXPECTED_RESULT()} <code>{expected}</code>
                  </Typography>
                )}
                {checked && checkedSlug === lessonSlug && (
                  <Lesson key={String(result)} matches={matches} />
                )}
                <ConsoleOutput />
                <ResultData result={result} />
              </Stack>
            )}
          </Stack>
        </StyledTabPanel>
        <StyledTabPanel
          value="2"
          sx={{
            p: 0,
            flex: 1,
            minHeight: 0,
          }}
          useScroll={false}
        >
          <CallstackTable />
        </StyledTabPanel>
      </TabContext>
    </PanelWrapper>
  );
};
