"use client";
import {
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
import {
  argsFor,
  challenge,
  heights,
  names,
  progress,
  terrain,
} from "./levels";
import styles from "./mission.module.css";
import { boards, check, decode } from "./route";
import { gridReads, type Read, variation } from "./solver";
import type { Frame, mount } from "./world";

const starter = {
  javascript:
    "function escapeMaze(grid) {\n  // Return the cell IDs in order\n  return [0];\n}",
  python:
    "def escape_maze(grid):\n    # Return the cell IDs in order\n    return [0]",
};
const preference = "dstruct:studio-language";
function load(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
    return true;
  } catch {
    return false;
  }
}

function Stage({ frame, pick }: { frame: Frame; pick: (id: number) => void }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const current = useRef({ frame, pick });
  const world = useRef<ReturnType<typeof mount> | undefined>(undefined);
  const [flat, setFlat] = useState(false);
  const [zoom, setZoom] = useState(1);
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
          );
      })
      .catch(fallback);
    return () => {
      alive = false;
      canvas.removeEventListener("webglcontextlost", fallback);
      world.current?.dispose();
      world.current = undefined;
    };
  }, [flat]);
  const { grid, path, step, bad } = frame;
  return (
    <div className={styles.stage}>
      <div className={styles.row}>
        <button onClick={() => setFlat(!flat)}>{flat ? "3D" : "2D"}</button>
        {!flat && (
          <>
            <span>Drag to orbit</span>
            <button
              aria-label="Zoom out"
              onClick={() => setZoom(Math.max(0.7, zoom - 0.15))}
            >
              −
            </button>
            <button
              aria-label="Zoom in"
              onClick={() => setZoom(Math.min(1.6, zoom + 0.15))}
            >
              +
            </button>
            <button
              onClick={() => {
                world.current?.reset();
                setZoom(1);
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
                    : id === (path[step] ?? 0)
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
            aria-label="3D maze. Switch to 2D for keyboard tiles."
            ref={ref}
          />
        </div>
      )}
    </div>
  );
}

type Props = { languages: Language[]; viewer: string | null };
export function Mission(props: Props) {
  const key = "dstruct:pip:solver:v1:" + JSON.stringify(props.viewer);
  const [state, setState] = useState(() => progress(load(key)));
  const [offline, setOffline] = useState(false);
  const { level, mask } = state;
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
      {...props}
      level={level}
      mask={mask}
      change={change}
      offline={offline}
    />
  );
}
const goals = [
  "Reach the gold beacon at 24. Any safe route wins.",
  "Reach 24 in eight moves. One charge per move.",
  "Find the shortest route through a different maze.",
  "Is the beacon reachable? Detect when a route is impossible.",
  "Cut diagonally. Use the fewest cells from 0 to 24.",
  "One charge breaks one raised wall. Minimize moves from 0 to 24.",
  "Find the earliest time Pip can swim from the top left to the bottom right.",
  "Cross from any top tile to any bottom tile. Find the last day a dry path remains.",
];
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
  languages,
  viewer,
  level,
  mask,
  change,
  offline,
}: Props & {
  level: number;
  mask: number;
  change: (target: number, earned?: number) => void;
  offline: boolean;
}) {
  const advanced = level >= 4,
    water = level >= 6;
  const board = Math.max(0, level - 1);
  const timeKey = "dstruct:pip:time:" + JSON.stringify([viewer, level]);
  const [time, updateTime] = useState(() => {
    const value = Number(load(timeKey));
    return Number.isInteger(value) &&
      value >= 0 &&
      value <= (level === 6 ? 24 : 25)
      ? value
      : 0;
  });
  function setTime(value: number) {
    updateTime(value);
    setSaved(save(timeKey, String(value)));
  }
  const suffix = level < 2 ? "" : ":" + level;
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
  const [language, setLanguage] = useState<Language>(() =>
    load(preference) === "python" ? "python" : "javascript",
  );
  const sourceFor = (lang: Language) =>
    load(draft(lang)) ??
    (level === 2 || level === 3
      ? load("dstruct:pip:v1:" + JSON.stringify([viewer, lang]))
      : null) ??
    template(lang);
  const [code, setCode] = useState(() => sourceFor(language));
  const enabled = languages.includes(language);
  const [saved, setSaved] = useState(true);
  const shell = useRef<HTMLElement>(null);
  const [reads, setReads] = useState<Read[]>([]);
  const [secondFailed, setSecondFailed] = useState(false);
  const [partial, setPartial] = useState(false);
  const [tile, setTile] = useState<number>();
  const [result, setResult] = useState<ReturnType<typeof check>>();
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [step, setStep] = useState(0);
  const [play, setPlay] = useState(false);
  const active = useRef<AbortController | null>(null);
  const [audio] = useState(createCuePlayer);
  const sound = useSyncExternalStore(
    subscribeToSound,
    soundEnabled,
    () => false,
  );
  const grid = advanced ? terrain(level, time) : boards[board]!;
  const route = result?.path ?? [];
  const reading = step < reads.length;
  const visited = useMemo(() => reads.map((read) => read.id), [reads]);
  const path = reading ? visited : route;
  const position = reading ? step : step - reads.length;
  const last = Math.max(0, reads.length + route.length - 1);
  const current = reads[step];
  const editor = useRef<HTMLTextAreaElement>(null);
  const line = current?.line ?? 0;
  // Follow the recorded statement without stealing keyboard focus from playback.
  useLayoutEffect(() => {
    const field = editor.current;
    if (!field || !line) return;
    const height = Number.parseFloat(getComputedStyle(field).lineHeight);
    const top = (line - 1) * height;
    if (
      top < field.scrollTop ||
      top + height > field.scrollTop + field.clientHeight - 16
    )
      field.scrollTop = Math.max(0, top - field.clientHeight / 3);
  }, [line]);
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
      reading ? 150 : 390,
    );
    return () => clearTimeout(timer);
  }, [play, step, last, reading]);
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
    active.current?.abort();
    active.current = null;
    audio.silence();
    setBusy(false);
    setPlay(false);
    setStep(0);
    setReads([]);
    setPartial(false);
    setSecondFailed(false);
    setTile(undefined);
    setResult(undefined);
    setError("");
  }
  const replay = useRef<HTMLElement>(null);
  // Keep Stop beside the editor until the result is available on small screens.
  useLayoutEffect(() => {
    if ((result || error) && matchMedia("(max-width:850px)").matches)
      replay.current?.scrollIntoView({ block: "start" });
  }, [result, error]);
  function reveal() {
    if (shell.current && matchMedia("(max-width:850px)").matches)
      shell.current.scrollTop = 0;
  }
  async function run() {
    if (!enabled) return;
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
      const value: unknown = await solve(args, true);
      const report = advanced
        ? challenge(level, typeof value === "number" ? value : null)
        : check(grid, value);
      let passed =
        report.valid && (level === 0 || level === 3 || report.optimal);
      if (report.valid && !passed) report.valid = false;
      if (passed) {
        const test = variation(level, report.path);
        passed = test.accepts(await solve(test.args, false));
        if (!passed) {
          setSecondFailed(true);
          report.valid = false;
          report.message =
            "Your code solved this board only. Check the second input below.";
        } else {
          report.message = "Both inputs passed.";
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
  const finished = !play && step === last;
  return (
    <main ref={shell} className={styles.shell} dir="ltr">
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
              setLanguage(lang);
              setCode(sourceFor(lang));
              save(preference, lang);
              window.dispatchEvent(new Event(preference));
            }}
          >
            <option value="javascript">JavaScript</option>
            <option value="python">Python</option>
          </select>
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
        <h1>{names[level]}</h1>
        <p>{goals[level]}</p>

        <p>
          {advanced
            ? [
                "Return the fewest cells including both ends. Use eight directions.",
                "Return the fewest moves with k wall breaks. Use four directions.",
                "Return the minimum water height. Use four directions.",
                "Return the last safe day. Use four directions.",
              ][level - 4]
            : "Return cell IDs from 0 to 24, including both ends. Move up, down, left or right. Return [] if blocked."}
        </p>
        <p>
          {level < 6 ? "0 = open · 1 = wall. " : ""}
          {!advanced ? "ID = row × 5 + column. " : ""}Your function must solve
          two inputs{advanced ? " of different sizes" : ""}.
        </p>
        <textarea
          ref={editor}
          wrap="off"
          data-line={line || undefined}
          style={
            line
              ? { backgroundPosition: "0 calc(8px + " + (line - 1) + "lh)" }
              : undefined
          }
          aria-label="Solution"
          maxLength={32768}
          spellCheck={false}
          autoCorrect="off"
          autoCapitalize="off"
          value={code}
          onChange={(event) => {
            clear();
            setCode(event.target.value);
            setSaved(save(draft(language), event.target.value));
          }}
        />
        {enabled ? (
          <button className={styles.primary} onClick={busy ? clear : run}>
            {busy ? "Stop" : "Run code"}
          </button>
        ) : (
          <>
            <p>
              Running code here is disabled. Save a runnable example to test on
              your device.
            </p>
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
          </>
        )}
        {!saved && (
          <p>Local storage unavailable. Copy your work before leaving.</p>
        )}
        {result && secondFailed && (
          <details open>
            <summary>Second input</summary>
            <pre>{JSON.stringify(variation(level, result.path).args)}</pre>
          </details>
        )}
        <details>
          <summary>Grid input &amp; rules</summary>
          <pre>
            {(advanced ? argsFor(level) : [grid])
              .map((arg) =>
                Array.isArray(arg)
                  ? arg.map((item) => JSON.stringify(item)).join("\n")
                  : String(arg),
              )
              .join("\n")}
          </pre>
          <p>
            {level === 7
              ? "Each day floods the next [row, column] starting at 1. Day 0 is dry."
              : level === 6
                ? "The numbers are heights. Water covers all heights up to the selected time."
                : "0 = open, 1 = wall."}{" "}
            Cell ID = row × 5 + column, counting from zero.{" "}
            {!advanced && "Return a list of up to 60 IDs or [] if blocked."}
          </p>
        </details>

        <details>
          <summary>Hint</summary>
          {hints[level]}
        </details>
      </section>
      <section aria-label="Pip replay" ref={replay}>
        <div className={styles.row}>
          <strong>
            {reading
              ? "Grid reads"
              : result
                ? advanced
                  ? "Example route"
                  : "Returned route"
                : "Pip’s maze"}
          </strong>
          <button
            aria-pressed={sound}
            onClick={() => {
              setSoundEnabled(!sound);
              if (!sound)
                void audio.unlock().catch(() => setSoundEnabled(false));
              else audio.silence();
            }}
          >
            Sound {sound ? "on" : "off"}
          </button>
        </div>
        <Stage
          frame={{
            grid,
            level,
            path,
            step: position,
            reading,
            playing: play,
            bad: reading ? undefined : result?.bad,
            zoom: 1,
            success: !!result?.valid && !reading,
          }}
          pick={setTile}
        />
        {tile !== undefined && (
          <small>
            Cell {tile} · row {Math.floor(tile / 5)}, column {tile % 5} ·{" "}
            {level === 6
              ? "height " + heights[tile]
              : grid.flat()[tile]
                ? "blocked"
                : "open"}
          </small>
        )}
        {water && (
          <label className={styles.row}>
            {level === 6 ? "Time" : "Day"} · {time}
            <input
              aria-label="Water timeline"
              type="range"
              min={0}
              max={level === 6 ? 24 : 25}
              value={time}
              onChange={(event) => {
                clear();
                setTime(+event.target.value);
              }}
            />
          </label>
        )}
        {last > 0 && (
          <div className={styles.row}>
            <button
              disabled={!last}
              onClick={() => {
                unlock();
                if (step === last) setStep(0);
                setPlay(!play);
              }}
            >
              {play ? "Pause" : step === last ? "Replay" : "Play"}
            </button>
            <button
              aria-label="Step back"
              disabled={!step}
              onClick={() => {
                unlock();
                setPlay(false);
                setStep(step - 1);
              }}
            >
              ‹
            </button>
            <input
              aria-label="Route position"
              type="range"
              min={0}
              max={last}
              value={step}
              onChange={(event) => {
                unlock();
                setPlay(false);
                setStep(+event.target.value);
              }}
            />
            <button
              aria-label="Step forward"
              disabled={step >= last}
              onClick={() => {
                unlock();
                setPlay(false);
                setStep(step + 1);
              }}
            >
              ›
            </button>
            <span>
              {step + 1} / {last + 1}
            </span>
          </div>
        )}
        {(busy || error || result) && (
          <div
            className={styles.status}
            role="status"
            data-warn={!!error || (!!result && !result.valid)}
          >
            {busy ? "Testing your solver…" : error || result?.message}
            {current ? (
              <small>
                Read · cell {current.id}{" "}
                {current.line > 0 && " · line " + current.line}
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
            )}
            {partial && (
              <small>Only the first part of the search was recorded.</small>
            )}
            {result && !reads.length && (
              <small>No indexed cell reads recorded.</small>
            )}
            {finished && result?.valid && mask === 255 && (
              <div>World complete · 8/8</div>
            )}
          </div>
        )}
      </section>
    </main>
  );
}
