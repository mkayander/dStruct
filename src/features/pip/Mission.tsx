"use client";
import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";

import type { Language } from "../sandbox/drafts";
import { createCuePlayer } from "../studio/scene/cuePlayer";
import {
  setSoundEnabled,
  soundEnabled,
  subscribeToSound,
} from "../studio/scene/soundPreference";
import { DownloadNotice } from "./DownloadNotice";
import { firstMove, gridDecision, movedOnce, starter } from "./firstMove";
import { FirstMove } from "./FirstMovePrompt";
import {
  argsFor,
  challenge,
  heights,
  names,
  progress,
  terrain,
} from "./levels";
import styles from "./mission.module.css";
import { load, preference, preferredLanguage, progressKey } from "./preference";
import { nextGoal } from "./progress";
import { ReplayIcon } from "./ReplayIcon";
import { boards, check, decode } from "./route";
import {
  gridReads,
  type Read,
  secondFailure,
  type SecondFailure,
} from "./solver";
import { SolverEditor } from "./SolverEditor";
import { TaskDetails, TaskHeading, WaterTimeline } from "./Task";
import { useSolutionFormat } from "./useSolutionFormat";
import type { Frame, mount } from "./world";

function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

const compactQuery = "(max-width: 850px)";
function subscribeWidth(notify: () => void) {
  const media = matchMedia(compactQuery);
  media.addEventListener?.("change", notify);
  return () => media.removeEventListener?.("change", notify);
}

function Stage({ frame, pick }: { frame: Frame; pick: (id: number) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const current = useRef({ frame, pick });
  const world = useRef<ReturnType<typeof mount> | undefined>(undefined);
  const [flat, setFlat] = useState(false);
  const angles = useRef<{ angle: number; tilt: number }[]>([]);
  const [zooms, setZooms] = useState({ primary: 1, secondary: 1 });
  const zoom = frame.comparison ? zooms.secondary : zooms.primary;
  const adjustZoom = useCallback((adjust: (value: number) => number) => {
    const key = current.current.frame.comparison ? "secondary" : "primary";
    setZooms((values) => ({
      ...values,
      [key]: Math.min(1.6, Math.max(0.7, adjust(values[key]))),
    }));
  }, []);
  useLayoutEffect(() => {
    current.current = { frame: { ...frame, zoom }, pick };
  });
  // Load geometry only on the mission route. A lost context leaves a tappable board.
  useEffect(() => {
    const canvas = ref.current;
    if (!canvas || flat) return;
    let alive = true;
    function fallback() {
      if (alive) setFlat(true);
    }
    canvas.addEventListener("webglcontextlost", fallback);
    void import("./world")
      .then(({ mount }) => {
        if (alive)
          world.current = mount(
            canvas,
            () => current.current.frame,
            (id) => current.current.pick(id),
            (factor) => adjustZoom((value) => value * factor),
            angles.current,
          );
      })
      .catch(fallback);
    return () => {
      alive = false;
      canvas.removeEventListener("webglcontextlost", fallback);
      world.current?.dispose();
      world.current = undefined;
    };
  }, [flat, adjustZoom]);
  const { grid, path, step, bad, comparison } = frame;
  const safe = comparison ? path.at(-1) : undefined;
  function label(id: number, wall: number) {
    if (comparison) {
      const state =
        id === bad
          ? wall
            ? "rejected, wall"
            : "rejected"
          : id === safe
            ? "last safe cell"
            : wall
              ? "wall"
              : "open";
      return "Maze 2, cell " + id + ", " + state;
    }
    if (frame.suggested === undefined) return;
    if (id === 0) return "Start at cell 0";
    if (id === frame.suggested) return "Suggested move to cell " + id;
  }
  return (
    <div className={styles.stage}>
      <div className={styles.row}>
        <button onClick={() => setFlat(!flat)}>{flat ? "3D" : "2D"}</button>
        {!flat && (
          <>
            <span>Drag to orbit &middot; Pinch or scroll to zoom</span>
            <button
              onClick={() => {
                world.current?.reset();
                adjustZoom(() => 1);
              }}
            >
              Reset
            </button>
          </>
        )}
      </div>
      {flat ? (
        <div className={styles.board}>
          {grid.flat().map((wall, id) => (
            <button
              key={id}
              onClick={() => pick(id)}
              data-suggested={
                frame.suggested !== undefined &&
                (id === 0 || id === frame.suggested)
              }
              aria-label={label(id, wall)}
              data-rejected={comparison && id === bad}
              data-safe={id === safe}
              data-current={frame.reading && path[step] === id}
              data-wet={frame.level === 6 ? !wall : frame.level === 7 && !!wall}
              data-wall={!!wall && frame.level < 6}
              aria-pressed={path.slice(0, step + 1).includes(id)}
            >
              {id === bad
                ? "×"
                : frame.level >= 6
                  ? ""
                  : wall
                    ? "▧"
                    : id === (path[step] ?? (comparison ? undefined : 0))
                      ? "●"
                      : id === 24
                        ? "◆"
                        : ""}
              {frame.level === 6 ? heights[id] : id}
            </button>
          ))}
        </div>
      ) : (
        <div className={styles.viewport}>
          <canvas
            role="img"
            tabIndex={0}
            aria-label={`${comparison ? "Maze 2, " : ""}3D maze, ${Math.round(zoom * 100)}%. Use + or - to zoom. Switch to 2D for keyboard tiles.`}
            onKeyDown={(event) => {
              if (event.ctrlKey || event.metaKey || event.altKey) return;
              const delta =
                event.key === "-"
                  ? -0.15
                  : event.key === "+" || event.key === "="
                    ? 0.15
                    : 0;
              if (!delta) return;
              event.preventDefault();
              adjustZoom((value) => value + delta);
            }}
            ref={ref}
          />
        </div>
      )}
    </div>
  );
}

type Props = { tracing: boolean; languages: Language[]; viewer: string | null };
export function Mission(props: Props) {
  const key = progressKey(props.viewer);
  // This viewer-scoped cache survives Quest remounts but never leaves the page.
  const [unsaved, setUnsaved] = useState(() => new Map<string, string>());
  function persist(key: string, value: string) {
    const stored = save(key, value);
    if (!stored || unsaved.has(key)) {
      setUnsaved((previous) => {
        const next = new Map(previous);
        if (stored) next.delete(key);
        else next.set(key, value);
        return next;
      });
    }
  }
  const [state, setState] = useState(() => progress(load(key)));
  const [wide, setWide] = useState(false);
  const [offline, setOffline] = useState(false);
  const { level, mask } = state;
  function reset() {
    try {
      localStorage.removeItem(key);
      setState({ level: 0, mask: 0 });
      setOffline(false);
    } catch {
      setOffline(true);
    }
  }
  function change(target: number, earned = 0) {
    const next = {
      level: target,
      mask: mask | earned | progress(load(key)).mask,
    };
    setState(next);
    setOffline(!save(key, JSON.stringify(next)));
  }
  return (
    <Quest
      key={level}
      unsaved={unsaved}
      persist={persist}
      {...props}
      level={level}
      mask={mask}
      reset={reset}
      change={change}
      offline={offline}
      wide={wide}
      toggle={() => setWide((value) => !value)}
    />
  );
}
const hints = [
  "Try keeping track of the cells you have already visited.",
  "Use a queue to explore one distance at a time.",
  "Will the same search work if the walls move?",
  "When the queue empties, which cells were never reached?",
  "Try all eight neighbors. Count the starting cell too.",
  "Remember both your position and remaining charge.",
  "At time t only heights up to t are open. Can you reach the exit one tick earlier?",
  "Start a search from every dry top tile. A day after the last crossing, every path must be cut.",
];
function Quest({
  unsaved,
  persist,
  tracing,
  languages,
  viewer,
  level,
  mask,
  reset,
  change,
  offline,
  wide,
  toggle,
}: Props & {
  unsaved: ReadonlyMap<string, string>;
  persist: (key: string, value: string) => void;
  level: number;
  mask: number;
  reset: () => void;
  change: (target: number, earned?: number) => void;
  offline: boolean;
  wide: boolean;
  toggle: () => void;
}) {
  const advanced = level >= 4,
    water = level >= 6;
  const board = Math.max(0, level - 1);
  const timeKey = "dstruct:pip:time:" + JSON.stringify([viewer, level]);
  const [time, updateTime] = useState(() => {
    const value = Number(unsaved.get(timeKey) ?? load(timeKey));
    return Number.isInteger(value) &&
      value >= 0 &&
      value <= (level === 6 ? 24 : 25)
      ? value
      : 0;
  });
  function setTime(value: number) {
    updateTime(value);
    persist(timeKey, String(value));
  }
  const suffix = level === 0 ? "" : ":" + level;
  const template = (lang: Language) =>
    !advanced
      ? starter[lang]
      : lang === "python"
        ? "def solve(" +
          (level === 7
            ? "rows, cols, cells"
            : level === 5
              ? "grid, k"
              : "grid") +
          "):\n    return 0"
        : "function solve(" +
          (level === 7
            ? "rows, cols, cells"
            : level === 5
              ? "grid, k"
              : "grid") +
          ") {\n  return 0;\n}";
  const draft = (lang: Language) =>
    "dstruct:pip:v1:" + JSON.stringify([viewer, lang]) + suffix;
  const [language, setLanguage] = useState<Language>(preferredLanguage);
  const readDraft = (key: string) => unsaved.get(key) ?? load(key);
  const sourceFor = (lang: Language) =>
    readDraft(draft(lang)) ??
    // Reuse the original solver until a level has its own draft.
    (level >= 1 && level <= 3
      ? readDraft("dstruct:pip:v1:" + JSON.stringify([viewer, lang]))
      : null) ??
    template(lang);
  const [code, setCode] = useState(() => sourceFor(language));
  const enabled = languages.includes(language);
  const saved = !unsaved.has(draft(language));
  const shell = useRef<HTMLElement>(null);
  const [reads, setReads] = useState<Read[]>([]);
  const [failure, setFailure] = useState<SecondFailure>();
  const [inspecting, setInspecting] = useState(false);
  const comparison = inspecting ? failure?.maze : undefined;
  const [partial, setPartial] = useState(false);
  const [earned, setEarned] = useState(false);
  const [tile, setTile] = useState<number>();
  const [result, setResult] = useState<ReturnType<typeof check>>();
  const [error, setError] = useState("");
  const [brief, setBrief] = useState<"initial" | "compact" | "pinned">(
    "initial",
  );
  const mobile = useSyncExternalStore(
    subscribeWidth,
    () => matchMedia(compactQuery).matches,
    () => false,
  );
  const expanded = brief === "pinned" || (brief === "initial" && !mobile);

  const [busy, setBusy] = useState(false);
  const formatter = useSolutionFormat(language, busy);
  const [step, setStep] = useState(0);
  const [play, setPlay] = useState(false);
  const [speed, setSpeed] = useState(1);
  const active = useRef<AbortController | null>(null);
  const [audio] = useState(createCuePlayer);
  const sound = useSyncExternalStore(
    subscribeToSound,
    soundEnabled,
    () => false,
  );
  const grid = advanced ? terrain(level, time) : boards[board]!;
  const [preview, setPreview] = useState(false);
  const hint = useRef<HTMLDetailsElement>(null);
  const move = firstMove(level, language, code, grid);
  const [hintOpen, setHintOpen] = useState(false);
  const [prediction, setPrediction] = useState<number>();
  const example =
    movedOnce(level, result) && result
      ? gridDecision(grid, result.path[1]!, language)
      : undefined;
  const suggested = preview ? move?.next : hintOpen ? example?.cell : undefined;
  const route = result?.path ?? [];
  const reading = step < reads.length;
  const visited = useMemo(() => reads.map((read) => read.id), [reads]);
  const path = reading ? visited : route;
  const position = reading ? step : step - reads.length;
  const last = Math.max(0, reads.length + route.length - 1);
  const current = reads[step];
  const occurrences = useMemo(() => {
    const counts = new Map<number, number>();
    return reads.map(({ id }) => {
      const count = (counts.get(id) ?? 0) + 1;
      counts.set(id, count);
      return count;
    });
  }, [reads]);
  const entry = advanced
    ? "solve"
    : language === "python"
      ? "escape_maze"
      : "escapeMaze";
  const args = advanced ? argsFor(level) : [grid];
  const invocation =
    entry + "(" + args.map((arg) => JSON.stringify(arg)).join(", ") + ")";
  // Navigation releases any pending run and its sound context.
  useEffect(() => {
    return () => {
      active.current?.abort();
      audio.dispose();
    };
  }, [audio]);
  function seek(target: number) {
    setEarned(false);
    unlock();
    setPlay(false);
    setStep(target);
  }
  function unlock() {
    if (sound) void audio.unlock().catch(() => setSoundEnabled(false));
  }
  // Single clock for the submitted route. No movement is inferred from code events.
  useEffect(() => {
    if (!play || step >= last) return;
    const timer = setTimeout(
      () => {
        setStep(step + 1);
        if (step + 1 === last) setPlay(false);
      },
      (reading ? 150 : 390) / speed,
    );
    return () => clearTimeout(timer);
  }, [play, step, last, reading, speed]);
  // Scrubbing and reversing use the destination cell’s voice.
  useEffect(() => {
    const cell = current?.id ?? result?.path[position];
    if (cell !== undefined && soundEnabled())
      audio.scrub({
        t: 0,
        kind: "cell",
        v: 1,
        x: 0,
        wave: { cells: [cell], columns: 5, rows: 5 },
      });
  }, [position, current, result, audio]);
  function clear() {
    setEarned(false);
    setPreview(false);
    if (example && hint.current) hint.current.open = false;
    setPrediction(undefined);
    active.current?.abort();
    active.current = null;
    audio.silence();
    setBusy(false);
    setPlay(false);
    setStep(0);
    setReads([]);
    setPartial(false);
    setFailure(undefined);
    setInspecting(false);
    setTile(undefined);
    setResult(undefined);
    setError("");
  }
  const replay = useRef<HTMLElement>(null);
  // Firefox restores the scroll offset of overflow containers on reload.
  useLayoutEffect(() => {
    if (matchMedia(compactQuery).matches && shell.current)
      shell.current.scrollTop = 0;
  }, []);

  const alignEditor = useCallback(() => {
    const editor = formatter.instance;
    if (!editor?.hasTextFocus() || !matchMedia(compactQuery).matches) return;
    editor
      .getDomNode()
      ?.closest('[data-testid="pip-editor"]')
      ?.scrollIntoView({ block: "start" });
    const caret = editor.getPosition();
    if (caret) editor.revealPositionInCenterIfOutsideViewport(caret);
  }, [formatter.instance]);
  // The keyboard may shrink the visual viewport without changing the layout viewport.
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport || !mobile) return;
    const container = shell.current;
    const resize = () => {
      container?.style.setProperty("--visible-height", viewport.height + "px");
      alignEditor();
    };
    viewport.addEventListener("resize", resize);
    return () => {
      viewport.removeEventListener("resize", resize);
      container?.style.removeProperty("--visible-height");
    };
  }, [mobile, alignEditor]);
  // Make the revealed condition and return action visible on compact screens.
  useLayoutEffect(() => {
    const panel = hint.current;
    if (prediction === undefined || !panel?.open) return;
    panel.scrollIntoView?.({ block: "start" });
    const orientation = matchMedia("(orientation: landscape)");
    function revealDecision() {
      if (panel?.open && panel.contains(document.activeElement))
        panel.scrollIntoView?.({ block: "start" });
    }
    orientation.addEventListener("change", revealDecision);
    return () => orientation.removeEventListener("change", revealDecision);
  }, [prediction]);
  function showCode() {
    if (example && hint.current) hint.current.open = false;
    setBrief("compact");
    formatter.instance?.focus();
    alignEditor();
  }
  function showBoard() {
    setBrief("compact");
    replay.current?.scrollIntoView({ block: "start" });
  }
  // Bring the board and its controls back into view for a deliberate run.
  useLayoutEffect(() => {
    if ((result || error || busy) && matchMedia(compactQuery).matches)
      replay.current?.scrollIntoView({ block: "start" });
  }, [result, error, busy]);
  function reveal() {
    if (shell.current && matchMedia("(max-width:850px)").matches)
      shell.current.scrollTop = 0;
  }
  async function run() {
    setBrief("compact");
    if (!enabled) return;
    formatter.cancel();
    clear();
    unlock();
    const token = new AbortController();
    active.current = token;
    setBusy(true);
    try {
      const [{ execute }, { PROTOCOL_VERSION }] = await Promise.all([
        import("../sandbox/client"),
        import("../sandbox/protocol"),
      ]);
      if (token.signal.aborted) return;
      const observed: Read[] = [];
      async function solve(input: unknown[], record: boolean) {
        const output = await execute(
          {
            id: crypto.randomUUID(),
            version: PROTOCOL_VERSION,
            language,
            code,
            entry,
            input: JSON.stringify(input),
            stdin: "",
            trace: record,
            ...(record
              ? { pip: level === 7 ? ("flood" as const) : ("grid" as const) }
              : {}),
          },
          token.signal,
          (events) => observed.push(...gridReads(events)),
        );
        if (token.signal.aborted) throw Error("Stopped");
        if (record) setPartial(output.limited);
        return advanced ? JSON.parse(output.value) : decode(output.value);
      }
      const value: unknown = await solve(args, tracing);
      const report = advanced
        ? challenge(level, typeof value === "number" ? value : null)
        : check(grid, value);
      const passed =
        report.valid && (level === 0 || level === 3 || report.optimal);
      if (report.valid && !passed) report.valid = false;
      if (passed) {
        const failed = await secondFailure(level, report.path, solve);
        if (token.signal.aborted) return;
        if (failed) {
          setFailure(failed);
          if (water) report.path = [];
          report.valid = false;
          report.message =
            "Your code solved this board only. Check the second input.";
        } else {
          report.message = "Both inputs passed.";
          setEarned(!(mask & (1 << level)));
          change(level, 1 << level);
        }
      }
      if (water && report.valid) setTime(report.best);
      const end = observed.length + report.path.length - 1;
      const motion =
        end > 0 && !matchMedia("(prefers-reduced-motion: reduce)").matches;
      setReads(observed);
      setResult(report);
      setStep(motion ? 0 : Math.max(0, end));
      setPlay(motion);
    } catch (reason) {
      if (!token.signal.aborted)
        setError(reason instanceof Error ? reason.message : "Unable to run.");
    } finally {
      if (!token.signal.aborted) setBusy(false);
    }
  }
  function go(target: number) {
    clear();
    reveal();
    change(target);
  }
  const playbackAction = play ? "Pause" : step === last ? "Replay" : "Play";
  const finished = !play && step === last;
  return (
    <main
      onKeyDown={(event) => {
        if (event.key === "Escape" && expanded && !event.defaultPrevented)
          setBrief("compact");
      }}
      ref={shell}
      data-wide={wide}
      className={styles.shell}
      dir="ltr"
    >
      <section>
        <div className={styles.row}>
          <strong>
            MAZE · {names.filter((_, index) => mask & (1 << index)).length}/8
          </strong>
          <select
            aria-label="Language"
            value={language}
            onChange={(event) => {
              const lang = event.target.value as Language;
              clear();
              formatter.cancel();
              setLanguage(lang);
              setCode(sourceFor(lang));
              save(preference, lang);
              window.dispatchEvent(new Event(preference));
            }}
          >
            <option value="javascript">JavaScript</option>
            <option value="python">Python</option>
          </select>
          <div
            className={styles.format}
            data-quiet={formatter.pending || formatter.success}
          >
            <button
              type="button"
              aria-label="Format code"
              aria-keyshortcuts="Shift+Alt+F"
              aria-busy={formatter.pending}
              title="Format code (Shift + Alt + F)"
              className={styles.expand}
              disabled={
                !formatter.instance || !code.trim() || busy || formatter.pending
              }
              onClick={() => {
                formatter.instance?.focus();
                formatter.format();
              }}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                {formatter.pending ? (
                  <path className={styles.spinning} d="M12 3a9 9 0 1 1-9 9" />
                ) : formatter.success ? (
                  <path stroke="var(--ds-action)" d="m4 12 5 5 11-11" />
                ) : (
                  <path d="M3 5h18M10 10h10M10 14h7M3 19h18M3 9l3 3-3 3" />
                )}
              </svg>
            </button>
            <span role="status">{formatter.message}</span>
          </div>
          <button
            type="button"
            onClick={toggle}
            className={styles.expand}
            aria-label={wide ? "Show app bar" : "Hide app bar"}
            title={wide ? "Show app bar" : "Hide app bar"}
          >
            <svg
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path
                d={
                  wide
                    ? "M9 3v6H3m12-6v6h6M3 15h6v6m6 0v-6h6"
                    : "M3 9V3h6m6 0h6v6M3 15v6h6m6 0h6v-6"
                }
              />
            </svg>
          </button>
        </div>
        <nav className={styles.track} aria-label="Maze levels">
          {names.map((name, index) => (
            <button
              key={name}
              title={name}
              aria-label={
                "Level " +
                (index + 1) +
                " " +
                name +
                (mask & (1 << index) ? ", completed" : "")
              }
              aria-current={index === level ? "step" : undefined}
              data-done={!!(mask & (1 << index))}
              onClick={() => {
                if (index !== level) go(index);
              }}
            >
              {index + 1}
            </button>
          ))}
        </nav>
        {offline && <p>Progress is available only in this tab.</p>}
        <TaskHeading
          level={level}
          expanded={expanded}
          toggle={() => setBrief(expanded ? "compact" : "pinned")}
        />
        <SolverEditor
          formatter={formatter}
          focus={() => {
            setBrief((value) =>
              mobile || value === "initial" ? "compact" : value,
            );
            if (mobile) requestAnimationFrame(alignEditor);
          }}
          key={language}
          code={code}
          language={language}
          line={comparison ? 0 : (current?.line ?? 0)}
          change={(value) => {
            clear();
            setCode(value);
            if (!offline && !load(progressKey(viewer))) change(level);
            persist(draft(language), value);
          }}
        />
        {code.length > 32768 && (
          <p>Shorten the solution to 32,768 characters to run it.</p>
        )}
        {!enabled && <DownloadNotice />}
        <div className={styles.actions}>
          <button type="button" onClick={showBoard}>
            {result || error ? "Results" : "Maze"}
          </button>
          <button
            type="button"
            disabled={!formatter.instance}
            onClick={showCode}
          >
            {comparison ? "Edit code" : "Code"}
          </button>
          {enabled ? (
            <button
              className={styles.primary}
              disabled={!busy && (!code.trim() || code.length > 32768)}
              onClick={busy ? clear : run}
            >
              {busy ? "Stop" : "Run code"}
            </button>
          ) : (
            <button
              className={styles.primary}
              onClick={() => {
                const file = new Blob(
                  [
                    code,
                    "\n\n",
                    language === "python" ? "print(" : "console.log(",
                    invocation,
                    ")\n",
                  ],
                  { type: "text/plain" },
                );
                const link = document.createElement("a");
                link.href = URL.createObjectURL(file);
                link.download =
                  "pip-" +
                  (level + 1) +
                  (language === "python" ? ".py" : ".js");
                link.click();
                setTimeout(() => URL.revokeObjectURL(link.href), 1000);
              }}
            >
              Download example
            </button>
          )}
        </div>
        {move && !busy && !error ? (
          <FirstMove
            move={move}
            formatter={formatter}
            preview={preview}
            toggle={() => {
              if (!preview && mobile) showBoard();
              setBrief("compact");
              setPreview(!preview);
            }}
          />
        ) : level === 0 ? (
          <div className={styles.draftState}>
            {saved ? "Draft saved on this device" : "Unsaved draft"}
            <span>{mask & 1 ? "Level checked" : "Practice"}</span>
          </div>
        ) : null}
        {(!saved || unsaved.has(timeKey)) && (
          <p>
            Local storage unavailable. Copy your work before leaving or
            reloading.
          </p>
        )}
        {failure && (
          <details open={!failure.maze}>
            <summary>Second input</summary>
            <pre>{JSON.stringify(failure.args)}</pre>
          </details>
        )}
        <details>
          <summary>Example input</summary>
          <pre>
            {(advanced ? argsFor(level) : [grid])
              .map((arg) =>
                Array.isArray(arg)
                  ? arg.map((item) => JSON.stringify(item)).join("\n")
                  : String(arg),
              )
              .join("\n")}
          </pre>
        </details>

        <details
          className={styles.hint}
          ref={hint}
          onToggle={(event) => {
            setHintOpen(event.currentTarget.open);
            if (!event.currentTarget.open) setPrediction(undefined);
          }}
        >
          <summary
            onKeyDown={(event) => {
              // Keep the first choice next after jumping here from the replay controls.
              if (
                event.key === "Tab" &&
                !event.shiftKey &&
                hint.current?.open &&
                example
              ) {
                event.preventDefault();
                hint.current.querySelector("button")?.focus();
              }
            }}
          >
            Hint
          </summary>
          {example ? (
            <div className={styles.decision}>
              <strong>How can Pip tell if the next cell is open?</strong>
              <span>
                Example · Cell {example.cell} → row {example.row}, column{" "}
                {example.column} → <code dir="ltr">{example.lookup}</code>
              </span>
              <div role="group" aria-label="Predict the cell">
                {["Open", "Blocked"].map((label, index) => (
                  <button
                    type="button"
                    key={label}
                    aria-pressed={prediction === index}
                    onClick={() => setPrediction(index)}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div role="status">
                {prediction !== undefined && (
                  <>
                    {prediction === example.value ? "Right! " : "Look again. "}
                    <code>{example.lookup}</code> is {example.value}. 0 means
                    open. 1 means a wall.
                    <pre dir="ltr">
                      {language === "python"
                        ? "path = [0]"
                        : "const path = [0];"}
                      {"\n"}
                      {example.condition}
                    </pre>
                    Which cell would you check next?
                  </>
                )}
              </div>
              <button type="button" onClick={showCode}>
                Back to code
              </button>
            </div>
          ) : (
            hints[level]
          )}
        </details>
        {mask !== 0 && (
          <details>
            <summary>
              Progress ·{" "}
              {names.filter((_, index) => mask & (1 << index)).length}/8 checked
            </summary>
            <p>
              Only solvers that pass both inputs count. Resetting clears checked
              levels and keeps your drafts.
            </p>
            <button
              type="button"
              onClick={() => {
                clear();
                reset();
                reveal();
              }}
            >
              Reset checked levels
            </button>
          </details>
        )}
      </section>
      <section aria-label="Pip replay" ref={replay}>
        <div className={styles.row}>
          <strong>
            {comparison
              ? "Maze 2 · Your answer"
              : reading
                ? "Grid reads"
                : result
                  ? advanced
                    ? "Example route"
                    : "Returned route"
                  : "Pip’s maze"}
          </strong>
          {!comparison && (
            <button
              className={styles.audio}
              title={sound ? "Mute sound" : "Enable sound"}
              aria-label="Sound"
              aria-pressed={sound}
              onClick={() => {
                setSoundEnabled(!sound);
                if (!sound)
                  void audio.unlock().catch(() => setSoundEnabled(false));
                else audio.silence();
              }}
            >
              <ReplayIcon name={sound ? "Sound" : "Muted"} />
            </button>
          )}
        </div>
        <Stage
          frame={
            comparison
              ? {
                  grid: comparison.grid,
                  comparison: true,
                  level,
                  path: comparison.report?.path ?? [],
                  step: (comparison.report?.path.length ?? 0) - 1,
                  playing: false,
                  bad: comparison.report?.bad,
                  zoom: 1,
                  success: false,
                }
              : {
                  grid,
                  suggested,
                  level,
                  path,
                  step: position,
                  reading,
                  playing: play,
                  bad: reading ? undefined : result?.bad,
                  zoom: 1,
                  success: earned && !reading,
                }
          }
          pick={setTile}
        />
        {tile !== undefined && (
          <small>
            Cell {tile} · row {Math.floor(tile / 5)}, column {tile % 5} ·{" "}
            {level === 6
              ? "height " + heights[tile]
              : (comparison?.grid ?? grid).flat()[tile]
                ? "blocked"
                : "open"}
          </small>
        )}
        {water && (
          <WaterTimeline
            level={level}
            time={time}
            change={(value) => {
              clear();
              setTime(value);
            }}
          />
        )}
        <div className={styles.playback}>
          {!comparison && last > 0 && (
            <div
              className={styles.transport}
              role="group"
              aria-label="Playback controls"
            >
              <button
                type="button"
                aria-label="Step back"
                title="Step back"
                disabled={!step}
                onClick={() => seek(step - 1)}
              >
                <ReplayIcon name="Back" />
              </button>
              <button
                type="button"
                className={styles.toggle}
                aria-label={playbackAction}
                title={playbackAction}
                onClick={() => {
                  unlock();
                  if (step === last) {
                    setEarned(false);
                    setStep(0);
                  }
                  setPlay(!play);
                }}
              >
                <ReplayIcon name={playbackAction} />
              </button>
              <button
                type="button"
                aria-label="Step forward"
                title="Step forward"
                disabled={step === last}
                onClick={() => seek(step + 1)}
              >
                <ReplayIcon name="Forward" />
              </button>
              <div className={styles.seek}>
                <svg aria-hidden="true" height="4" width="100%">
                  <rect width="100%" height="4" rx="2" fill="#ffffff38" />
                  <rect
                    width={(100 * step) / last + "%"}
                    height="4"
                    rx="2"
                    fill="currentColor"
                  />
                </svg>
                {reads.length > 0 && route.length > 0 && (
                  <span
                    aria-hidden="true"
                    className={styles.phase}
                    style={{ left: (100 * reads.length) / last + "%" }}
                  />
                )}
                <input
                  aria-label="Route position"
                  aria-valuetext={`Step ${step + 1} of ${last + 1}, ${reading ? "grid read" : advanced ? "example route" : "returned route"}, cell ${path[position]}`}
                  type="range"
                  min={0}
                  max={last}
                  value={step}
                  onPointerDown={() => setPlay(false)}
                  onChange={(event) => seek(Number(event.target.value))}
                />
              </div>
              <span className={styles.count} aria-hidden="true">
                {step + 1} / {last + 1}
              </span>
              <select
                aria-label="Playback speed"
                title="Playback speed"
                value={speed}
                onChange={(event) => setSpeed(Number(event.target.value))}
              >
                {[0.5, 1, 2, 4].map((rate) => (
                  <option key={rate} value={rate}>
                    {rate}&times;
                  </option>
                ))}
              </select>
            </div>
          )}
          {(busy || error || result) && (
            <div
              className={styles.status}
              role="status"
              data-warn={!!error || (!!result && !result.valid)}
            >
              {failure?.maze ? (
                <div className={styles.compare} data-inspecting={!!comparison}>
                  <div>
                    <strong>
                      {comparison ? "Maze 2 · Failed" : "Maze 1 · Passed"}
                    </strong>
                    <span>
                      {comparison ? comparison.caption : "Maze 2 failed."}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      setPlay(false);
                      audio.silence();
                      setTile(undefined);
                      setInspecting(!comparison);
                      if (mobile) showBoard();
                    }}
                  >
                    {comparison ? "Back to maze 1" : "Inspect maze 2"}
                  </button>
                  {comparison && !mobile && (
                    <button
                      type="button"
                      disabled={!formatter.instance}
                      onClick={showCode}
                    >
                      Edit code
                    </button>
                  )}
                </div>
              ) : busy ? (
                "Testing your solver…"
              ) : (
                error ||
                (movedOnce(level, result) ? (
                  <>
                    Pip moved! Reach 24, then solve a second grid.{" "}
                    <button
                      type="button"
                      onClick={() => {
                        if (hint.current) {
                          hint.current.open = true;
                          hint.current.querySelector("summary")?.focus();
                          hint.current.scrollIntoView({ block: "start" });
                        }
                      }}
                    >
                      See hint
                    </button>
                  </>
                ) : (
                  result?.message
                ))
              )}
              {!comparison &&
                (current ? (
                  <small>
                    Read · cell {current.id}{" "}
                    {current.line > 0 && " · line " + current.line}
                    {occurrences[step]! > 1 &&
                      " · read " + occurrences[step] + "×"}
                    {current.line > 0 && (
                      <code className={styles.source}>
                        {code.split(/\r?\n/)[current.line - 1]?.trim()}
                      </code>
                    )}
                  </small>
                ) : (
                  route.length > 0 && (
                    <small>
                      {advanced ? "Example route" : "Your route"} ·{" "}
                      {route.join(" → ")}
                    </small>
                  )
                ))}
              {!comparison && partial && (
                <small>Only the first part of the search was recorded.</small>
              )}
              {!comparison &&
                result &&
                !reads.length &&
                !move &&
                !movedOnce(level, result) && (
                  <small>
                    {tracing
                      ? "No indexed cell reads recorded."
                      : "Recording is off. Only the result is available."}
                  </small>
                )}
              {finished && result?.valid && (
                <div className={styles.nextGoal}>
                  {mask === 255
                    ? "World complete · 8/8"
                    : earned
                      ? "Level " + (level + 1) + " checked"
                      : "Already checked"}
                  <button
                    type="button"
                    onClick={() => go(nextGoal(level, mask))}
                  >
                    {mask === 255
                      ? "Replay level 1"
                      : "Next · Level " + (nextGoal(level, mask) + 1)}
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      </section>
      <div className={styles.brief} id="pip-task" hidden={!expanded}>
        <TaskDetails level={level} close={() => setBrief("compact")} />
      </div>
    </main>
  );
}
