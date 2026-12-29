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
              data-wall={!!wall}
              aria-pressed={path.slice(0, step + 1).includes(id)}
            >
              {id === bad
                ? "×"
                : wall
                  ? "▧"
                  : id === (path[step] ?? 0)
                    ? "●"
                    : id === 24
                      ? "◆"
                      : ""}
              {id}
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

export function Mission({
  languages,
  viewer,
}: {
  languages: Language[];
  viewer: string | null;
}) {
  const draft = (lang: Language) =>
    "dstruct:pip:v1:" + JSON.stringify([viewer, lang]);
  const [language, setLanguage] = useState<Language | undefined>(
    () => languages.find((item) => item === load(preference)) ?? languages[0],
  );
  const [code, setCode] = useState(() =>
    language ? (load(draft(language)) ?? starter[language]) : "",
  );
  const [commands, setCommands] = useState(false);
  const moveKey = "dstruct:pip:moves:v1:" + JSON.stringify(viewer);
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
  const [board, setBoard] = useState(0);
  const [short, setShort] = useState(false);
  const [plain, setPlain] = useState(false);
  const [input, setInput] = useState("0");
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
  const grid = boards[board]!;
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
    const report = check(grid, value);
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
          entry: language === "python" ? "escape_maze" : "escapeMaze",
          input: JSON.stringify([grid]),
          stdin: "",
          trace: false,
        },
        token.signal,
        () => {},
      );
      if (!token.signal.aborted) {
        if (output.limited)
          setError("Run limit reached. Try a shorter solution.");
        else show(decode(output.value));
      }
    } catch (reason) {
      if (!token.signal.aborted)
        setError(reason instanceof Error ? reason.message : "Unable to run.");
    } finally {
      if (!token.signal.aborted) setBusy(false);
    }
  }
  const drawing =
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
          <strong>MAZE · 0{board + 1}</strong>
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
        <h1>
          {plain
            ? "Maze paths"
            : short
              ? "Save the battery"
              : "Help Pip escape"}
        </h1>
        <p>
          {board === 2
            ? "Can anyone reach the beacon?"
            : short
              ? "Reach 24 in the fewest moves. One charge per move."
              : "Reach the gold beacon at 24. Any safe route wins."}
        </p>
        <Stage
          frame={{
            grid,
            path,
            step,
            bad: result?.bad,
            plain,
            zoom: 1,
            success: !!result?.valid,
          }}
          pick={(id) => {
            if (language || commands) {
              setError("Select Draw to build a route by tapping tiles.");
              return;
            }
            if (result?.bad !== undefined) manual([...path, id].join(","));
            else if (input === "0" && id === 0) return;
            else manual(input ? input + "," + id : String(id));
          }}
        />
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
            <small>Your route · {path.join(" → ")}</small>
          )}
          {finished &&
            result?.valid &&
            board !== 2 &&
            (!short || result.optimal) && (
              <button
                onClick={() => {
                  if (result.optimal) {
                    clear();
                    setBoard(board + 1);
                    setInput("0");
                  } else setShort(true);
                }}
              >
                {result.optimal ? "Try next board" : "Try 8 moves"}
              </button>
            )}
        </div>
      </section>
      <section>
        <div className={styles.row}>
          {["Escape", "Shortest"].map((name, index) => (
            <button
              key={name}
              aria-pressed={short === !!index}
              onClick={() => setShort(!!index)}
            >
              {name}
            </button>
          ))}
          <select
            aria-label="Board"
            value={board}
            onChange={(event) => {
              clear();
              reveal();
              setBoard(+event.target.value);
              setInput("0");
            }}
          >
            <option value="0">First maze</option>
            <option value="1">New maze</option>
            <option value="2">Blocked</option>
          </select>
        </div>
        <h2>
          {language
            ? "Write your solution"
            : commands
              ? "Program Pip"
              : "Build a route"}
        </h2>
        <p>
          {commands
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
            }}
          >
            Draw
          </button>
          <button
            aria-pressed={commands}
            onClick={() => {
              clear();
              setLanguage(undefined);
              setCommands(true);
            }}
          >
            Commands
          </button>
          {languages.map((lang) => (
            <button
              key={lang}
              aria-pressed={language === lang}
              onClick={() => {
                if (lang === language) return;
                clear();
                setCommands(false);
                setLanguage(lang);
                setCode(load(draft(lang)) ?? starter[lang]);
                save(preference, lang);
                window.dispatchEvent(new Event(preference));
              }}
            >
              {lang === "python" ? "Python" : "JavaScript"}
            </button>
          ))}
        </div>
        {commands ? (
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
            {!languages.length && (
              <p>
                Try Commands to program Pip with four moves. JavaScript and
                Python are unavailable here.
              </p>
            )}
          </>
        )}
        <details>
          <summary>Grid input &amp; rules</summary>
          <pre>{grid.map((row) => JSON.stringify(row)).join("\n")}</pre>
          <p>
            0 = open, 1 = wall. Cell ID = row × 5 + column, counting from zero.
            Up to 60 entries. Revisits cost charge. Return a list of IDs, e.g.
            [0, 1] for a 1 × 2 open grid. Clear the route field to submit an
            empty list.
          </p>
        </details>
        {!plain && (
          <details>
            <summary>Hint</summary>Store a path to each new cell. Check
            boundaries before moving and skip walls.
            <details>
              <summary>Shortest path hint</summary>Use a queue. Visit each cell
              once, exploring paths in order of length. Stop when you reach 24.
            </details>
          </details>
        )}
      </section>
    </main>
  );
}
