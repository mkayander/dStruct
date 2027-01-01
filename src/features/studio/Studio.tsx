"use client";
import Image from "next/image";
import Link from "next/link";
import {
  lazy,
  type ReactNode,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";

import { recordJourney } from "#/features/cookieConsent/lib/journey";
import home from "#/features/homePage/ui/studio/home.module.css";
import type { Locales } from "#/i18n/i18n-types";
import { localePathForPage } from "#/i18n/localePathForPage";
import { useI18nContext } from "#/shared/hooks/useI18nContext";
import { Control, Glyph, Select } from "#/shared/ui/studio/Controls";
import ui from "#/shared/ui/studio/controls.module.css";

import type { GraphExample } from "./graphExamples";
import { lessonSlug } from "./lesson";
import { families, type Scene, scenes, studioHref } from "./manifest";
import { MazeFrontier } from "./MazeFrontier";
import { PipInvitation } from "./PipInvitation";
import { recording } from "./recording";
import type { RangeInspection, Stage, StageState } from "./scene/runtime";
import { SourcePanel, usePython } from "./SourcePanel";
import { pythonStep } from "./starters";
import styles from "./studio.module.css";
import { useStageFocus } from "./useStageFocus";
import { variableName, watchScene } from "./watch";

const GraphPlayer = lazy(() => import("./GraphPlayer"));

function Comparison({
  scene,
  choose,
}: {
  scene: Scene;
  choose: (item: Scene) => void;
}) {
  const [open, setOpen] = useState(false);
  const controls = useRef<HTMLDivElement>(null);
  function select(item: Scene) {
    choose(item);
    const group = controls.current;
    if (
      group &&
      group.getBoundingClientRect().bottom > window.innerHeight - 280
    ) {
      group.scrollIntoView({ block: "start" });
    }
  }
  const variants = scenes.filter((item) => item.mode === scene.mode);
  const totals = useMemo(() => {
    if (!open) return [];
    return scenes
      .filter((item) => item.mode === scene.mode)
      .map((item) => {
        const trace = recording(item);
        const [first, second] = trace.steps.at(-1)!.stats;
        return { item, first, second: trace.aux.max ?? second };
      });
  }, [open, scene.mode]);
  if (variants.length === 1) return null;
  const maze = scene.mode === 2;
  return (
    <div ref={controls} className={styles.compare}>
      <div>
        <Select
          aria-label="Algorithm"
          value={scene.id}
          onChange={(event) => {
            const next = variants.find(
              (item) => item.id === event.target.value,
            );
            if (next) select(next);
          }}
        >
          {variants.map((item) => (
            <option key={item.id} value={item.id}>
              {item.name}
            </option>
          ))}
        </Select>
        <Control onClick={() => setOpen(!open)} aria-expanded={open}>
          Compare {variants.length}
        </Control>
      </div>
      {open && (
        <table>
          <caption>
            {maze
              ? "Same maze · DFS can take a longer route"
              : "Same 60 values · totals for this order"}
          </caption>
          <thead>
            <tr>
              <th>Algorithm</th>
              <th>{maze ? "Visited" : "Comparisons"}</th>
              <th>{maze ? "Moves" : "Swaps"}</th>
            </tr>
          </thead>
          <tbody>
            {totals.map(({ item, first, second }) => {
              return (
                <tr key={item.id} data-current={item.id === scene.id}>
                  <th>
                    <button onClick={() => select(item)}>{item.name}</button>
                  </th>
                  <td>{first}</td>
                  <td>{second}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}
    </div>
  );
}
export function StudioHero({
  children,
  locale,
}: {
  children: ReactNode;
  locale: Locales;
}) {
  const [scene, setScene] = useState<Scene>(scenes[0]);
  const [step, setStep] = useState(0);
  const python = usePython();
  const [graph, setGraph] = useState(false);
  const [graphExample, setGraphExample] = useState<GraphExample>();
  const [graphNote, setGraphNote] = useState("");
  const trace = useMemo(() => recording(scene), [scene]);
  const moment = trace.steps[step] ?? trace.steps[0]!;
  const selectedSource = python
    ? pythonStep(scene, moment)
    : { source: trace.src, line: moment.line };
  const target = graph ? graphExample : scene;
  function choose(item: Scene) {
    if (item !== scene || graph) {
      setGraph(false);
      setStep(0);
      setScene(item);
    }
  }
  const { LL } = useI18nContext();
  const hero = (
    <section className={styles.hero}>
      <div className={styles.lead}>{children}</div>
      <div className={styles.gallery}>
        <div
          className={styles.tabs}
          role="group"
          aria-label={LL.HOME_SECTION_TRY_DEMOS()}
        >
          {families.map((item) => (
            <Control
              key={item.id}
              aria-pressed={!graph && item.mode === scene.mode}
              onClick={() => choose(item)}
            >
              <Image
                src={item.poster}
                width={68}
                height={42}
                unoptimized
                alt=""
              />
              {["Sorting", "Tree", "Maze"][item.mode]}
            </Control>
          ))}
          <Control
            aria-pressed={graph}
            onClick={() => {
              if (!graph) {
                setGraphExample(undefined);
                setGraph(true);
              }
            }}
          >
            <Image
              src="/studio/scene-3.webp"
              width={68}
              height={42}
              unoptimized
              alt=""
            />
            Graph
          </Control>
        </div>
        <a
          className={styles.adventure}
          href={localePathForPage(locale, "/playground?view=pip")}
        >
          <svg aria-hidden="true" width="30" height="32" viewBox="0 0 30 32">
            <ellipse cx="15" cy="27" rx="7" ry="3" fill="#ffcc72" />
            <rect x="7" y="16" width="16" height="10" rx="5" fill="#89dcff" />
            <path d="M15 7V3" stroke="#85ffed" />
            <circle cx="15" cy="3" r="2" fill="#75fff0" />
            <rect x="2" y="6" width="26" height="16" rx="8" fill="#dcfaff" />
            <rect x="4" y="10" width="22" height="11" rx="6" fill="#041932" />
            <path
              d="M11 14v3m8-3v3"
              stroke="#61ffed"
              strokeWidth="2.5"
              strokeLinecap="round"
            />
          </svg>{" "}
          <PipInvitation />
        </a>
        {graph ? (
          <Suspense fallback={<p>Loading graph…</p>}>
            <GraphPlayer
              onNote={setGraphNote}
              onExample={setGraphExample}
              onStep={setStep}
            />
          </Suspense>
        ) : (
          <>
            <Comparison key={scene.mode} scene={scene} choose={choose} />
            <Player
              key={scene.id}
              sharedTrace={trace}
              scene={scene}
              intro={scene === scenes[0]}
              onStep={setStep}
            />
          </>
        )}
      </div>
      {target && (
        <div className={styles.actions}>
          <Link
            data-testid="cta-to-playground"
            onClick={() => recordJourney("open")}
            prefetch={false}
            href={studioHref(locale, target, step, python)}
            className={ui.primary}
          >
            {LL.STUDIO_EDIT()}
            <Glyph name="arrow" />
          </Link>
          <span>
            {target.title} · {python ? "Python" : "JavaScript"}
          </span>
        </div>
      )}
    </section>
  );
  return (
    <>
      {hero}
      <div className={home.body}>
        <section className={home.swap}>
          <div>
            <span className={ui.label}>
              {target?.title ?? "Graph"} · {step + 1}
            </span>
            <h2 id="landing-capabilities-heading">
              {graph
                ? graphNote || LL.STUDIO_CHALLENGE()
                : scene === scenes[0] && step === 0
                  ? LL.STUDIO_WORKED()
                  : moment.event.replace(/<\/?b>/g, "")}
            </h2>
            <p>
              {graph
                ? !target
                  ? LL.STUDIO_LOCAL_GRAPH()
                  : graphExample?.method === "Dijkstra"
                    ? LL.STUDIO_PRIORITY_RULE()
                    : graphExample?.method === "DFS"
                      ? LL.STUDIO_DFS_RULE()
                      : LL.STUDIO_QUEUE_RULE()
                : scene === scenes[0] && step === 0
                  ? LL.STUDIO_SWAP()
                  : moment.reason}
            </p>
            {target && (
              <Link
                href={studioHref(locale, target, step, python)}
                prefetch={false}
              >
                {LL.STUDIO_EDIT()} ↗
              </Link>
            )}
          </div>
          {!graph && scene === scenes[0] && step === 0 ? (
            <div className={home.diagram}>
              <div>
                Before <b>7</b>
                <span>···</span>
                <b>1</b>
              </div>
              <div>
                After <b>1</b>
                <span>···</span>
                <b>7</b>
              </div>
            </div>
          ) : !graph ? (
            <code className={styles.snippet}>
              {selectedSource.source.split("\n")[selectedSource.line - 1]}
            </code>
          ) : null}
        </section>
        <Link
          className={home.lesson}
          prefetch={false}
          href={
            localePathForPage(
              locale,
              "/playground/" + lessonSlug + "/case-1/solution-1",
            ) +
            "?view=code&demo=debug" +
            (python ? "&language=python" : "")
          }
        >
          {LL.LESSON_CTA()} →
        </Link>
      </div>
    </>
  );
}

type PlayerProps = {
  liveAction?: ReactNode;
  sharedTrace?: ReturnType<typeof recording>;
  scene: Scene;
  initial?: number;
  intro?: boolean;
  onStep?: (step: number) => void;
};

export function Player({
  sharedTrace,
  liveAction,
  scene,
  intro = false,
  initial = 0,
  onStep,
}: PlayerProps) {
  const { LL } = useI18nContext();
  const trace = useMemo(
    () => sharedTrace ?? recording(scene),
    [scene, sharedTrace],
  );
  const mount = useRef<HTMLDivElement>(null);
  const stage = useRef<Stage | null>(null);

  const inspectRanges = useCallback(
    (value?: RangeInspection) => stage.current?.inspectRanges(value),
    [],
  );
  const resume = useRef<number | null>(null);
  const [status, setStatus] = useState<StageState>({
    step: initial,
    playing: false,
    sound: false,
    fallback: false,
  });
  const [adjusted, setAdjusted] = useState<boolean>();
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [audioFailed, setAudioFailed] = useState(false);
  const [code, setCode] = useState(false);
  const { focus, frame, toggleFocus } = useStageFocus();
  const python = usePython();
  const { playing, step, sound, fallback } = status;
  const operation = trace.steps[step]!;
  const [dismissed, setDismissed] = useState(false);
  const watch = watchScene(scene, trace, step);
  const current = watch.updates.at(-1);
  // A swap repeats the last pointer positions. Compare writes within this call only.
  const prior =
    current &&
    watch.updates.findLast(
      (update) =>
        update.frame === current.frame &&
        Object.entries(current.values).some(
          ([key, value]) =>
            update.values[key] !== undefined && update.values[key] !== value,
        ),
    )?.values;
  const change =
    !liveAction &&
    step > 0 &&
    !playing &&
    !dismissed &&
    !code &&
    prior &&
    Object.entries(current.values).find(
      ([key, value]) => prior[key] !== undefined && prior[key] !== value,
    );
  const last = trace.steps.length - 1;
  // Keep the stage outside the React tree. Discard imports that finish after navigation.
  useEffect(() => {
    const host = mount.current;
    if (
      !host ||
      typeof IntersectionObserver === "undefined" ||
      process.env.NEXT_PUBLIC_DSTRUCT_RENDERER === "poster"
    )
      return;
    let cancelled = false;
    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries.some((entry) => entry.isIntersecting)) return;
        observer.disconnect();
        void import("./scene/runtime")
          .then(({ mountStage }) => {
            if (cancelled) return;
            setAdjusted(undefined);
            stage.current = mountStage(
              host,
              trace,
              resume.current ?? initial,
              intro && resume.current === null,
              (state) => {
                resume.current = state.step;
                setStatus(state);
                onStep?.(state.step);
              },
              setAdjusted,
            );
            setReady(true);
          })
          .catch(() => {
            if (!cancelled) {
              host.replaceChildren();
              setFailed(true);
            }
          });
      },
      { rootMargin: "240px 0px" },
    );
    observer.observe(host);
    return () => {
      cancelled = true;
      observer.disconnect();
      stage.current?.dispose();
      stage.current = null;
    };
  }, [trace, initial, intro, onStep]);
  const content = (
    <>
      <div className={styles.top}>
        <div>
          {!liveAction && <h2>{LL.HOME_PILLAR_REPLAY_TITLE()}</h2>}
          <span>
            {LL.STUDIO_RECORDING()}
            {ready && (fallback ? " · 2D" : " · 3D")}
          </span>
        </div>
        {!focus && liveAction}
        <Control
          aria-expanded={code}
          onClick={() => setCode(!code)}
          aria-label={LL.STUDIO_CODE()}
        >
          <Glyph name="code" />
          <span>{liveAction ? LL.STUDIO_CODE() : LL.CODE()}</span>
        </Control>
        <Control
          aria-label={LL.STUDIO_SOUND()}
          aria-pressed={sound}
          disabled={
            !ready ||
            audioFailed ||
            process.env.NEXT_PUBLIC_DSTRUCT_SOUND === "off"
          }
          onClick={() =>
            void stage.current?.audio().catch(() => setAudioFailed(true))
          }
        >
          <Glyph name={sound ? "sound" : "muted"} />
        </Control>
        <Control
          aria-label={focus ? LL.STUDIO_EXIT() : LL.STUDIO_FOCUS()}
          onClick={toggleFocus}
        >
          <Glyph name={focus ? "close" : "expand"} />
        </Control>
      </div>
      <div className={styles.view}>
        <div className={styles.world}>
          {!ready && (
            <Image fill unoptimized priority src={scene.poster} alt="" />
          )}
          <div
            ref={mount}
            className={styles.mount}
            role="img"
            aria-label={scene.title + " · " + operation.reason}
            aria-description={ready ? LL.STUDIO_KEYS() : undefined}
            tabIndex={ready ? 0 : undefined}
          />
          {change && (
            <button
              type="button"
              className={styles.change}
              onClick={() => setDismissed(true)}
            >
              {variableName(change[0], python)} {prior[change[0]]} → {change[1]}{" "}
              <span aria-hidden="true">×</span>
              <span className={styles.sr}>{LL.CLOSE_CHANGE()}</span>
            </button>
          )}
          {!change && ready && adjusted === undefined && (
            <div className={styles.hint} aria-hidden="true">
              <span>{LL.STUDIO_CAMERA()}</span>
              <span>{LL.STUDIO_TOUCH()}</span>
            </div>
          )}
          {ready && adjusted && (
            <Control
              className={styles.reset}
              title={LL.STUDIO_RESET()}
              aria-label={LL.STUDIO_RESET()}
              onClick={() => {
                mount.current?.focus({ preventScroll: true });
                stage.current?.resetView();
              }}
            >
              <Glyph name="reset" />
            </Control>
          )}
        </div>
        {code && (
          <SourcePanel
            label={trace.meta[3]}
            onInspect={scene.mode === 0 ? inspectRanges : undefined}
            watch={watch}
            onPause={() => stage.current?.pause()}
            position={step}
            playing={playing}
            {...(python
              ? pythonStep(scene, operation)
              : { source: trace.src, line: operation.line })}
          />
        )}
      </div>
      {scene.mode === 2 && (
        <MazeFrontier
          operation={operation}
          path={trace.aux.path!}
          stack={scene.id === "maze-dfs-v1"}
          onPause={() => stage.current?.pause()}
        />
      )}
      {failed && <p role="status">{LL.HOME_LANDING_PREVIEW_LOAD_FAILED()}</p>}
      {audioFailed && <p role="status">{LL.STUDIO_AUDIO_ERROR()}</p>}
      <div className={styles.readout}>
        <strong aria-live={playing ? "off" : "polite"}>
          {operation.event.replace(/<\/?b>/g, "")}
        </strong>
        <span>
          {trace.meta[1]} <b>{operation.stats[0]}</b> · {trace.meta[2]}{" "}
          <b>{operation.stats[1]}</b>
        </span>
      </div>
      <div
        className={styles.transport}
        onClickCapture={() => recordJourney("demo")}
        onInputCapture={() => recordJourney("demo")}
      >
        <Control
          disabled={!ready || step === 0}
          aria-label={LL.HOME_PREVIEW_STEP_BACK()}
          onClick={() => stage.current?.step(-1)}
        >
          <Glyph name="back" />
        </Control>
        <Control
          data-primary="true"
          disabled={!ready}
          aria-label={
            playing
              ? LL.HOME_LANDING_PREVIEW_PAUSE()
              : LL.HOME_LANDING_PREVIEW_PLAY()
          }
          onClick={() => stage.current?.toggle()}
        >
          <Glyph name={playing ? "pause" : "play"} />
        </Control>
        <Control
          disabled={!ready || step === last}
          aria-label={LL.HOME_PREVIEW_STEP_FORWARD()}
          onClick={() => stage.current?.step(1)}
        >
          <Glyph name="next" />
        </Control>
        <input
          type="range"
          min="0"
          max={last}
          value={step}
          disabled={!ready}
          aria-label={LL.HOME_PILLAR_REPLAY_TITLE()}
          aria-valuetext={LL.HOME_PREVIEW_STEP_PROGRESS({
            step: step + 1,
            total: last + 1,
          })}
          onChange={(event) => stage.current?.seek(+event.target.value)}
        />
        <span>
          {step + 1}/{last + 1}
        </span>
        <Select
          disabled={!ready}
          defaultValue="1"
          aria-label={LL.STUDIO_SPEED()}
          onChange={(event) => stage.current?.rate(+event.target.value)}
        >
          {[0.25, 0.5, 1, 1.5, 2].map((speed) => (
            <option key={speed} value={speed}>
              {speed}×
            </option>
          ))}
        </Select>
      </div>
      {code && <p className={styles.reason}>{operation.reason}</p>}
    </>
  );
  return (
    <div className={ui.theme + " " + styles.player}>
      <div
        ref={frame}
        className={styles.frame}
        data-focus={focus}
        onKeyDown={(event) => {
          if (event.key === "Escape" && focus) toggleFocus();
        }}
      >
        {content}
      </div>
    </div>
  );
}
