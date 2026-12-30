"use client";
import {
  useEffect,
  useLayoutEffect,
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
import { boards, check, decode, moves } from "./route";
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
        <canvas
          role="img"
          aria-label="3D maze. Switch to 2D for keyboard tiles."
          ref={ref}
        />
      )}
    </div>
  );
}

type Props = { languages: Language[]; viewer: string | null };
export function Mission(props: Props) {
  const key = "dstruct:pip:world:v1:" + JSON.stringify(props.viewer);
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
      key={Math.max(1, level)}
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
  "Is the beacon reachable? Submit an empty route if blocked.",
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
  const board = Math.max(0, level - 1),
    short = level === 1;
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
  const [language, setLanguage] = useState<Language | undefined>(() =>
    ["draw", "commands"].includes(
      load("dstruct:pip:mode:" + JSON.stringify(viewer) + suffix) ?? "",
    )
      ? undefined
      : (languages.find((item) => item === load(preference)) ?? languages[0]),
  );
  const [code, setCode] = useState(() =>
    language
      ? (load(draft(language)) ??
        (level === 2 || level === 3
          ? load("dstruct:pip:v1:" + JSON.stringify([viewer, language]))
          : null) ??
        template(language))
      : "",
  );
  const modeKey = "dstruct:pip:mode:" + JSON.stringify(viewer) + suffix;
  const [commands, setCommands] = useState(
    () => !advanced && load(modeKey) === "commands",
  );
  const moveKey = "dstruct:pip:moves:v1:" + JSON.stringify(viewer) + suffix;
  const [program, setProgram] = useState(
    () => load(moveKey) ?? "right(2)\ndown(1)",
  );
  const [lines, setLines] = useState<number[]>([]);
  function editMoves(value: string) {
    clear();
    setProgram(value);
    setSaved(save(moveKey, value));
  }
  function runMoves() {
    clear();
    unlock();
    reveal();
    try {
      const answer = moves(program);
      setLines(answer.lines);
      show(answer.route);
    } catch (reason) {
      setError(
        reason instanceof Error
          ? reason.message
          : "Check the movement commands.",
      );
    }
  }
  const [saved, setSaved] = useState(true);
  const shell = useRef<HTMLElement>(null);
  const [plain, setPlain] = useState(false);
  const routeKey = "dstruct:pip:route:" + JSON.stringify(viewer) + suffix;
  const [input, updateInput] = useState(() => load(routeKey) ?? "0");
  function setInput(text: string) {
    updateInput(text);
    setSaved(save(routeKey, text));
  }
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
  const path = result?.path ?? [];
  const last = Math.max(0, path.length - 1);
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
    const timer = setTimeout(() => {
      setStep(step + 1);
      if (step + 1 === last) setPlay(false);
    }, 390);
    return () => clearTimeout(timer);
  }, [play, step, last]);
  // Scrubbing and reversing use the destination cell’s voice.
  useEffect(() => {
    const cell = result?.path[step];
    if (cell !== undefined && soundEnabled())
      audio.scrub({
        t: 0,
        kind: "cell",
        v: 1,
        x: 0,
        wave: { cells: [cell], columns: 5, rows: 5 },
      });
  }, [step, result, audio]);
  function clear() {
    active.current?.abort();
    active.current = null;
    audio.silence();
    setBusy(false);
    setPlay(false);
    setStep(0);
    setLines([]);
    setResult(undefined);
    setError("");
  }
  function show(value: unknown, animate = true) {
    const report = advanced ? challenge(level, value) : check(grid, value);
    if (level === 2 && report.optimal)
      report.message = "Shortest route found on a new maze!";
    if (water && report.valid) setTime(report.best);
    if (report.valid && (level === 0 || level === 3 || report.optimal)) {
      change(level, level < 2 ? (report.optimal ? 3 : 1) : 1 << level);
    }
    const motion =
      animate &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches &&
      report.path.length > 1;
    setResult(report);
    setStep(motion ? 0 : Math.max(0, report.path.length - 1));
    setPlay(motion);
  }
  function reveal() {
    if (shell.current && matchMedia("(max-width:850px)").matches)
      shell.current.scrollTop = 0;
  }
  function manual(text: string, animate = false) {
    clear();
    unlock();
    if (animate) reveal();
    setInput(text);
    if (!/^\s*\d+(\s*,\s*\d+)*\s*$/.test(text) && text.trim() !== "") {
      setError("Use comma-separated cell IDs.");
      return;
    }
    show(text.trim() ? text.split(",").map(Number) : [], animate);
  }
  async function run() {
    if (!language) return;
    clear();
    unlock();
    reveal();
    const token = new AbortController();
    active.current = token;
    setBusy(true);
    try {
      const [{ execute }, { PROTOCOL_VERSION }] = await Promise.all([
        import("../sandbox/client"),
        import("../sandbox/protocol"),
      ]);
      if (token.signal.aborted) return;
      const output = await execute(
        {
          id: crypto.randomUUID(),
          version: PROTOCOL_VERSION,
          language,
          code,
          entry: advanced
            ? "solve"
            : language === "python"
              ? "escape_maze"
              : "escapeMaze",
          input: JSON.stringify(advanced ? argsFor(level) : [grid]),
          stdin: "",
          trace: false,
        },
        token.signal,
        () => {},
      );
      if (!token.signal.aborted) {
        if (output.limited)
          setError("Run limit reached. Try a shorter solution.");
        else if (advanced) {
          const value: unknown = JSON.parse(output.value);
          show(typeof value === "number" ? value : null);
        } else show(decode(output.value));
      }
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
  const drawing =
    !advanced &&
    !language &&
    !commands &&
    result &&
    !result.valid &&
    result.path.length > 0 &&
    result.bad === undefined &&
    result.path.length === input.split(",").length;
  const finished = !play && step === last;
  return (
    <main ref={shell} className={styles.shell} dir="ltr">
      <section>
        <div className={styles.row}>
          <strong>
            MAZE · {names.filter((_, index) => mask & (1 << index)).length}/8
          </strong>
          <button aria-pressed={plain} onClick={() => setPlain(!plain)}>
            Interview
          </button>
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
              onClick={() => go(index)}
            >
              {index + 1}
            </button>
          ))}
        </nav>
        {offline && <p>Progress is available only in this tab.</p>}
        <h1>{plain ? "Maze paths" : names[level]}</h1>
        <p>{goals[level]}</p>
        <Stage
          frame={{
            grid,
            level,
            path,
            step,
            playing: play,
            bad: result?.bad,
            plain,
            zoom: 1,
            success: !!result?.valid && (level === 0 || !!result.optimal),
          }}
          pick={(id) => {
            if (water) return;
            if (language || commands) {
              setError("Select Draw to build a route by tapping tiles.");
              return;
            }
            if (result?.bad !== undefined) manual([...path, id].join(","));
            else if (input === "0" && id === 0) return;
            else manual(input ? input + "," + id : String(id));
          }}
        />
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
        <div className={styles.row}>
          <button
            disabled={!last}
            onClick={() => {
              unlock();
              if (step === last) setStep(0);
              setPlay(!play);
            }}
          >
            {play ? "Pause" : "Replay"}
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
            {step}
            {short && board !== 2 ? " / 8" : ""} moves
          </span>
        </div>
        <div
          className={styles.status}
          role="status"
          data-warn={!!error || (!!result && !result.valid && !drawing)}
        >
          {busy
            ? "Running locally…"
            : error ||
              (finished
                ? drawing
                  ? "Cell " + path[step] + " · Continue to the beacon."
                  : result?.message
                : "Cell " + path[step]) ||
              (language
                ? "Complete the function, then run it."
                : commands
                  ? "Write one move per line, then run your route."
                  : level === 7
                    ? "Cross from mint to gold. Avoid blue water."
                    : level === 6
                      ? "Numbers show heights. Swim on blue tiles only."
                      : level === 5
                        ? "Tap a route through one wall. One charge available."
                        : level === 4
                          ? "Tap adjacent tiles, including diagonals."
                          : "Tap tiles starting next to 0. Purple tiles are walls.")}
          {commands && lines.length > 1 && (
            <small>
              Instructions · Line{" "}
              {lines[
                finished && !result?.valid && path.length < lines.length
                  ? path.length
                  : step
              ] || 1}
            </small>
          )}
          {result && path.length > 0 && (
            <small>
              {(advanced && language) || water ? "Example route" : "Your route"}{" "}
              · {path.join(" → ")}
            </small>
          )}
          {finished &&
            result?.valid &&
            (level === 0 || level === 3 || result.optimal) && (
              <div>
                {mask === 255 && <div>✦ World complete · 8/8</div>}
                {level === 0 && !result.optimal ? (
                  <button onClick={() => go(1)}>Try 8 moves</button>
                ) : level < 7 ? (
                  <button onClick={() => go(level < 2 ? 2 : level + 1)}>
                    Try next board
                  </button>
                ) : (
                  <button
                    onClick={() =>
                      go(
                        Math.max(
                          0,
                          names.findIndex((_, index) => !(mask & (1 << index))),
                        ),
                      )
                    }
                  >
                    {mask === 255 ? "Play again" : "Continue adventure"}
                  </button>
                )}
              </div>
            )}
        </div>
      </section>
      <section>
        <div className={styles.row}>
          {level < 2 &&
            ["Escape", "Shortest"].map((name, index) => (
              <button
                key={name}
                aria-pressed={level === index}
                onClick={() => go(index)}
              >
                {name}
              </button>
            ))}
          <select
            aria-label="Board"
            value={board}
            onChange={(event) =>
              go(+event.target.value === 0 ? 0 : +event.target.value + 1)
            }
          >
            {["First maze", "New maze", "Blocked", ...names.slice(4)].map(
              (name, index) => (
                <option key={name} value={index}>
                  {name}
                </option>
              ),
            )}
          </select>
        </div>
        <h2>
          {language
            ? "Write your solution"
            : water
              ? "Test your prediction"
              : commands
                ? "Program Pip"
                : "Build a route"}
        </h2>
        <p>
          {advanced
            ? language
              ? [
                  "Return the fewest cells, including both ends. Eight directions.",
                  "Return the fewest moves with k wall breaks. Four directions.",
                  "Return the minimum water height. Four directions.",
                  "Return the final safe day. Four directions.",
                ][level - 4]
              : water
                ? "Drag the timeline. Blue tiles are water. " +
                  (level === 6
                    ? "Swim on blue tiles only."
                    : "Stay on dry tiles.")
                : "Tap tiles or enter cell IDs. " +
                  (level === 4
                    ? "Diagonal moves allowed."
                    : "Move up, down, left or right.")
            : commands
              ? "Start at 0. Each command moves Pip the number of tiles in parentheses. Use [] if blocked."
              : "Start at 0. Move up, down, left or right. Include both ends. Return an empty list if blocked."}
        </p>
        <div className={styles.row}>
          <button
            aria-pressed={!language && !commands}
            onClick={() => {
              clear();
              reveal();
              setCommands(false);
              setLanguage(undefined);
              save(modeKey, "draw");
            }}
          >
            {water ? "Timeline" : "Draw"}
          </button>
          {!advanced && (
            <button
              aria-pressed={commands}
              onClick={() => {
                clear();
                setLanguage(undefined);
                setCommands(true);
                save(modeKey, "commands");
              }}
            >
              Commands
            </button>
          )}
          {languages.map((lang) => (
            <button
              key={lang}
              aria-pressed={language === lang}
              onClick={() => {
                if (lang === language) return;
                clear();
                setCommands(false);
                setLanguage(lang);
                setCode(load(draft(lang)) ?? template(lang));
                save(preference, lang);
                save(modeKey, lang);
                window.dispatchEvent(new Event(preference));
              }}
            >
              {lang === "python" ? "Python" : "JavaScript"}
            </button>
          ))}
        </div>
        {water && !language ? (
          <button
            className={styles.primary}
            onClick={() => {
              clear();
              reveal();
              unlock();
              show(time);
            }}
          >
            Check {level === 6 ? "time" : "day"} {time}
          </button>
        ) : commands ? (
          <>
            <textarea
              aria-label="Movement commands"
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="off"
              maxLength={1024}
              value={program}
              onChange={(event) => editMoves(event.target.value)}
            />
            <div className={styles.row}>
              {["up", "down", "left", "right"].map((name) => (
                <button
                  key={name}
                  onClick={() =>
                    editMoves((program.trimEnd() + "\n" + name + "(1)").trim())
                  }
                >
                  {name}
                </button>
              ))}
            </div>
            <button className={styles.primary} onClick={runMoves}>
              Run moves
            </button>
            {!saved && (
              <p>Local storage unavailable. Copy your work before leaving.</p>
            )}
          </>
        ) : language ? (
          <>
            <textarea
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
            <button className={styles.primary} onClick={busy ? clear : run}>
              {busy ? "Stop" : "Run code"}
            </button>
            {!saved && (
              <p>Local storage unavailable. Copy your work before leaving.</p>
            )}
          </>
        ) : (
          <>
            <input
              aria-label="Cell IDs"
              maxLength={180}
              value={input}
              onChange={(event) => {
                clear();
                setInput(event.target.value);
              }}
            />
            <div className={styles.row}>
              <button
                onClick={() => manual(input.split(",").slice(0, -1).join(","))}
              >
                Undo
              </button>
              <button
                onClick={() => {
                  clear();
                  reveal();
                  setInput("0");
                }}
              >
                Restart
              </button>
              <button
                className={styles.primary}
                onClick={() => manual(input, true)}
              >
                Test route
              </button>
            </div>
            {level === 3 && (
              <button onClick={() => manual("", true)}>No route</button>
            )}
            {!languages.length && !advanced && (
              <p>
                Try Commands to program Pip with four moves. JavaScript and
                Python are unavailable here.
              </p>
            )}
          </>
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
        {!plain && (
          <details>
            <summary>Hint</summary>
            {hints[level]}
          </details>
        )}
      </section>
    </main>
  );
}
