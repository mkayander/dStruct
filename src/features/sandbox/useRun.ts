import { useEffect, useRef, useState } from "react";

import { useI18nContext } from "#/shared/hooks/useI18nContext";

import { position } from "./checkpoints";
import { execute, prepare } from "./client";
import type { Language } from "./drafts";
import { type Job, type Observation, PROTOCOL_VERSION } from "./protocol";
import { type Cursor, timeline } from "./timeline";
import { display, unpack } from "./watch";

const empty = timeline([]);
const start: Cursor = { index: 0, direction: "seek" };

export function useRun(graphics: boolean, playground: boolean) {
  const { LL } = useI18nContext();
  const prepared = useRef<ReturnType<typeof prepare> | null>(null);
  const controller = useRef<AbortController | null>(null);
  const [preparation, setPreparation] = useState<{
    active: boolean;
    message: string;
  }>();
  const [busy, setBusy] = useState(false);
  const [started, setStarted] = useState(false);
  const [message, setMessage] = useState("");
  const [after, setAfter] = useState("");
  const [stdout, setStdout] = useState("");
  const [returned, setReturned] = useState<string | null>();
  const [id, setId] = useState("");
  const [trace, setTrace] = useState(empty);
  const [cursor, setCursor] = useState(start);
  const [playing, setPlaying] = useState(false);
  const [raw, setRaw] = useState(false);
  const [speed, setSpeed] = useState(1);
  const [limited, setLimited] = useState(false);
  const [stale, setStale] = useState(false);
  const [caller, setCaller] = useState<number>();
  const positioned = useRef(false);
  const index = cursor.index;
  const playback = position(trace.checkpoints, index, raw);
  const { next } = playback;
  const last = trace.steps.length - 1;

  function discard() {
    prepared.current?.close();
    prepared.current = null;
    setPreparation(undefined);
  }
  function warm(language: Language) {
    if (prepared.current?.language === language && prepared.current.available)
      return;
    discard();
    setPreparation({ active: true, message: LL.SANDBOX_PREPARING() });
    try {
      // Only a language crosses this boundary. Edits can proceed while the
      // empty interpreter starts. Only Run may later claim it for one job.
      const blank = prepare(language, (message) => {
        if (prepared.current !== blank) return;
        const active = blank.available;
        if (!active) prepared.current = null;
        setPreparation({ active, message });
      });
      prepared.current = blank;
    } catch (error) {
      setPreparation({
        active: false,
        message:
          error instanceof Error ? error.message : LL.SANDBOX_UNAVAILABLE(),
      });
    }
  }
  function clear(status = "", edited = false) {
    controller.current?.abort();
    controller.current = null;
    setBusy(false);
    setStarted(false);
    setPlaying(false);
    setTrace(empty);
    setLimited(false);
    setRaw(false);
    setCursor(start);
    setCaller(undefined);
    setMessage(status);
    setAfter("");
    setStdout("");
    setReturned(undefined);
    positioned.current = false;
    setStale(edited && (stale || !!id));
    setId("");
  }
  // Navigation must release both an unused interpreter and an executing one.
  useEffect(
    () => () => {
      prepared.current?.close();
      prepared.current = null;
      controller.current?.abort();
      setPreparation(undefined);
      setBusy(false);
      setPlaying(false);
    },
    [],
  );
  // Playback only commits actual events. Camera motion never advances the cursor.
  useEffect(() => {
    if (!playing) return;
    const timer = setTimeout(() => {
      if (next === undefined) setPlaying(false);
      else {
        setCursor({ index: next, from: index, direction: "forward" });
        if (next === last) setPlaying(false);
      }
    }, 520 / speed);
    return () => clearTimeout(timer);
  }, [playing, index, next, last, speed]);
  function seek(target: number, direction: Cursor["direction"] = "seek") {
    setPlaying(false);
    setCaller(undefined);
    positioned.current = true;
    setCursor({
      index: target,
      from: direction === "seek" ? undefined : index,
      direction,
    });
  }
  function toggle() {
    if (index === last) seek(playback.target(0));
    setCaller(undefined);
    setPlaying(!playing);
  }

  async function run(request: Omit<Job, "version" | "id">) {
    clear();
    const token = new AbortController();
    controller.current = token;
    const runId = crypto.randomUUID();
    setId(runId);
    setBusy(true);
    const steps: Observation[] = [];
    // Once claimed the execution controller owns cancellation. Language
    // switches must not detach its frame before Stop is acknowledged.
    const runtime = prepared.current;
    prepared.current = null;
    setPreparation(undefined);
    if (runtime && !runtime.available) runtime.close();
    let paint = 0;
    function publish() {
      paint = 0;
      if (token.signal.aborted) return;
      const data = timeline(steps);
      setTrace(data);
      // Commit the first completed write as soon as its batch arrives.
      // Later batches cannot override a manual seek.
      // The plain lab opens on the first inspectable bindings, skipping a
      // Python module prelude while retaining JavaScript's first call.
      if (!positioned.current && !playground && data.firstBinding > 0) {
        positioned.current = true;
        setCursor({ index: data.firstBinding, direction: "seek" });
      }
      if (!positioned.current && playground && data.start > 0) {
        positioned.current =
          data.steps[data.start]?.changes.some(
            (change) => !!change.before && !!change.after,
          ) ?? false;
        setCursor({ index: data.start, direction: "seek" });
      }
    }
    try {
      const result = await execute(
        { ...request, id: runId, version: PROTOCOL_VERSION },
        token.signal,
        (batch) => {
          if (token.signal.aborted) return;
          const first = !steps.length;
          steps.push(...batch);
          if (first) publish();
          else if (!paint) paint = requestAnimationFrame(publish);
        },
        {
          prepared: runtime ?? undefined,
          graphics,
          onStart: () => {
            if (!token.signal.aborted) setStarted(true);
          },
        },
      );
      if (token.signal.aborted) return;
      setLimited(result.limited);
      setStdout(result.stdout ?? "");
      setAfter(display(unpack(result.argumentsAfter)));
      // Python exec has no expression result. Keep its sentinel separate
      // from the serialized JSON "null" of a function returning None.
      const script = request.language === "python" && !request.entry;
      setReturned(script ? null : result.value);
      setMessage(
        (result.limited
          ? LL.SANDBOX_LIMITED({ count: steps.length }) + " "
          : "") +
          (script && playground
            ? LL.SANDBOX_SCRIPT_DONE()
            : LL.SANDBOX_RESULT() + " · " + display(unpack(result.value))),
      );
    } catch (error) {
      if (!token.signal.aborted)
        setMessage(
          error instanceof Error && error.name !== "ZodError"
            ? error.message
            : LL.SANDBOX_BAD_ENTRY(),
        );
    } finally {
      if (paint) {
        cancelAnimationFrame(paint);
        publish();
      }
      runtime?.close();
      if (!token.signal.aborted) {
        controller.current = null;
        setBusy(false);
      }
    }
  }
  return {
    id,
    busy,
    started,
    trace,
    cursor,
    playing,
    speed,
    caller,
    message,
    after,
    returned,
    stdout,
    stale,
    limited,
    preparation,
    warm,
    discard,
    clear,
    run,
    seek,
    toggle,
    setPlaying,
    setSpeed,
    setCaller,
    playback,
    raw,
    details(enabled: boolean) {
      setPlaying(false);
      positioned.current = true;
      setRaw(enabled);
    },
  };
}

export type RunState = ReturnType<typeof useRun>;
