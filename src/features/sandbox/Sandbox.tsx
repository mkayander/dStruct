"use client";

import { useMemo, useRef, useState } from "react";

import { useHasMounted } from "#/shared/hooks/useHasMounted";
import { useI18nContext } from "#/shared/hooks/useI18nContext";
import { Control, Glyph } from "#/shared/ui/studio/Controls";
import ui from "#/shared/ui/studio/controls.module.css";

import { CaseControls } from "./CaseControls";
import {
  blank,
  changeCase,
  download,
  type Draft,
  type Drafts,
  initial,
  type Language,
  persist,
  remember,
  restore,
} from "./drafts";
import { candidates, planInput } from "./entry";
import { compare } from "./expectation";
import { ReplayPanel } from "./ReplayPanel";
import styles from "./sandbox.module.css";
import { SourceEditor } from "./SourceEditor";
import { inspected, type Pin } from "./timeline";
import { useRun } from "./useRun";

type Release = { languages: Language[]; tracing: boolean; graphics: boolean };
const lab: Release = {
  languages: ["javascript", "python"],
  tracing: true,
  graphics: true,
};

type Props = {
  release?: Release;
  playground?: boolean;
  viewer?: string | null;
};

export const Sandbox: React.FC<Props> = (props) => {
  const mounted = useHasMounted();
  // The editor must already own its inputs when the first paste arrives.
  return !mounted ? null : <Workspace {...props} />;
};

const Workspace: React.FC<Props> = ({
  release = lab,
  playground = false,
  viewer = null,
}) => {
  const { LL } = useI18nContext();
  const [helpers, setHelpers] = useState(false);
  const [record, setRecord] = useState(release.tracing);
  const [drafts, setDrafts] = useState<Drafts>(() =>
    playground
      ? {
          javascript: restore(viewer, "javascript"),
          python: restore(viewer, "python"),
        }
      : initial,
  );
  const [language, setLanguage] = useState<Language>(() => {
    if (playground)
      try {
        const preferred = localStorage.getItem("dstruct:studio-language");
        if (
          (preferred === "python" || preferred === "javascript") &&
          release.languages.includes(preferred)
        )
          return preferred;
      } catch {
        /* Storage is optional. */
      }
    return release.languages[0]!;
  });
  const [results, setResults] = useState(false);
  const [notice, setNotice] = useState("");
  const [pin, setPin] = useState<Pin>();
  const inputField = useRef<HTMLInputElement>(null);
  const entryField = useRef<HTMLInputElement>(null);
  const state = useRun(release.graphics, playground);
  const { busy, trace, cursor, caller, after } = state;
  const view = useMemo(
    () => inspected(trace, cursor, pin, caller),
    [trace, cursor, pin, caller],
  );
  const draft = drafts[language];
  const current = draft.cases[draft.selected]!;
  const comparison = useMemo(
    () =>
      !playground || state.returned === undefined
        ? undefined
        : state.returned === null || !current.expected.trim()
          ? "none"
          : compare(current.expected, state.returned),
    [playground, current.expected, state.returned],
  );
  const options = useMemo(
    () => (playground ? candidates(draft.code, language) : []),
    [playground, draft.code, language],
  );
  const choose = options.length > 1 || !!options[0]?.script;
  const ambiguous = playground && !draft.manual && choose;
  const entry =
    playground && !draft.manual
      ? options.length === 1 && !choose
        ? options[0]!.name
        : ""
      : draft.entry;
  const candidate = options.find((option) => option.name === entry);
  const plan = useMemo(
    () => planInput(current.input, candidate),
    [current.input, candidate],
  );
  const diagnostic = plan.error
    ? LL[
        ("SANDBOX_" + plan.error) as
          | "SANDBOX_JSON"
          | "SANDBOX_REQUIRED"
          | "SANDBOX_KEYWORDS"
          | "SANDBOX_NAMED"
      ]() + (plan.name ? " · " + plan.name : "")
    : "";

  function select(next?: Pin) {
    state.setPlaying(false);
    setPin(next);
  }
  function edit(patch: Partial<Draft>) {
    state.clear("", true);
    setPin(undefined);
    setNotice("");
    setResults(false);
    const next = { ...draft, ...patch };
    setDrafts({ ...drafts, [language]: next });
    if (playground) remember(viewer, language, next);
  }
  function changeLanguage(next: Language) {
    // An explicit choice can also reselect a restored Python preference.
    // Hydration, editing, the lab and other languages never start a VM.
    const warmPython = playground && next === "python";
    if (language === next) {
      if (warmPython && !busy) state.warm(next);
      return;
    }
    state.clear();
    if (warmPython) state.warm(next);
    else state.discard();
    setPin(undefined);
    setNotice("");
    setResults(false);
    setLanguage(next);
    if (playground)
      try {
        localStorage.setItem("dstruct:studio-language", next);
        window.dispatchEvent(new Event("dstruct:studio-language"));
      } catch {
        /* Keep the language in memory. */
      }
  }
  function replace(next: Draft) {
    if (
      playground &&
      draft !== initial[language] &&
      !confirm(LL.SANDBOX_REPLACE())
    )
      return;
    edit({ ...next, manual: false });
  }
  function toggleRun() {
    setPin(undefined);
    if (busy) {
      state.clear(LL.SANDBOX_STOPPED());
      return;
    }
    if (ambiguous || diagnostic || draft.code.length > 32768) {
      state.clear(
        ambiguous ? LL.SANDBOX_SELECT() : diagnostic || LL.SANDBOX_LONG(),
      );
      setResults(false);
      if (ambiguous) entryField.current?.focus();
      else if (diagnostic) inputField.current?.focus();
      return;
    }
    setResults(true);
    void state.run({
      language,
      code: draft.code,
      stdin: current.stdin,
      entry,
      input: plan.json,
      trace: record,
      helpers: language === "javascript" && helpers,
    });
  }
  return (
    <main
      className={
        ui.theme +
        " " +
        styles.shell +
        (playground ? " " + styles.playground : "")
      }
      data-results={results}
    >
      <header className={styles.header}>
        <div>
          <span className={ui.label}>{LL.SANDBOX_LOCAL()}</span>
          <h1>{LL.SANDBOX_TITLE()}</h1>
        </div>
        {playground && (
          <nav aria-label={LL.PLAYGROUND()}>
            <Control
              aria-pressed={!results}
              onClick={() => {
                state.setPlaying(false);
                setResults(false);
              }}
            >
              {LL.CODE()}
            </Control>
            <Control aria-pressed={results} onClick={() => setResults(true)}>
              {LL.RESULTS()}
            </Control>
          </nav>
        )}
        <Control
          data-primary="true"
          disabled={!busy && !draft.code.trim()}
          onClick={toggleRun}
        >
          <Glyph name={busy ? "close" : "play"} />
          {busy ? LL.SANDBOX_STOP() : LL.RUN()}
        </Control>
      </header>
      <div className={styles.status}>
        <output>{busy ? LL.SANDBOX_RUNNING() : state.message}</output>
        {busy && !state.started && <span>{LL.SANDBOX_BOOT()}</span>}
        {state.stale && <span>{LL.SANDBOX_STALE()}</span>}
        {comparison && (
          <span aria-live="polite">
            {comparison === "matches"
              ? LL.SANDBOX_MATCH()
              : comparison === "differs"
                ? LL.SANDBOX_DIFFER()
                : comparison === "none"
                  ? LL.SANDBOX_UNCHECKED()
                  : LL.SANDBOX_UNVERIFIED()}
          </span>
        )}
      </div>
      <div className={styles.grid}>
        <section className={styles.code} aria-label={LL.SANDBOX_EDITOR()}>
          <div className={styles.row}>
            {release.languages.map((key) => (
              <Control
                key={key}
                aria-pressed={language === key}
                onClick={() => changeLanguage(key)}
              >
                {key === "python" ? "Python" : "JavaScript"}
              </Control>
            ))}
          </div>
          {playground ? (
            <SourceEditor
              code={draft.code}
              language={language}
              view={view}
              select={select}
              change={(code) => edit({ code, manual: false })}
            />
          ) : (
            <textarea
              aria-label={LL.SANDBOX_SOURCE()}
              dir="ltr"
              spellCheck={false}
              autoCorrect="off"
              autoCapitalize="off"
              rows={13}
              value={draft.code}
              maxLength={32768}
              onChange={(event) => edit({ code: event.target.value })}
            />
          )}
          <div className={styles.pair}>
            <label>
              {LL.SANDBOX_ENTRY()}
              <input
                ref={entryField}
                value={entry}
                maxLength={80}
                spellCheck={false}
                autoComplete="off"
                placeholder={
                  ambiguous ? LL.SANDBOX_CHOOSE() : LL.SANDBOX_SCRIPT()
                }
                onChange={(event) =>
                  edit({ entry: event.target.value, manual: true })
                }
              />
            </label>
            <label>
              {playground ? LL.SANDBOX_NAMED_INPUT() : LL.SANDBOX_INPUT()}
              <input
                ref={inputField}
                value={current.input}
                dir="ltr"
                autoComplete="off"
                spellCheck={false}
                aria-invalid={!!diagnostic}
                maxLength={8192}
                onChange={(event) =>
                  edit(changeCase(draft, { input: event.target.value }))
                }
              />
            </label>
          </div>
          {playground && (
            <>
              {choose && (
                <div className={styles.row}>
                  <select
                    aria-label={LL.SANDBOX_CHOOSE()}
                    value={ambiguous ? "?" : entry}
                    onChange={(event) =>
                      edit({ entry: event.target.value, manual: true })
                    }
                  >
                    <option value="?" disabled>
                      {LL.SANDBOX_CHOOSE()}
                    </option>
                    <option value="">{LL.SANDBOX_SCRIPT()}</option>
                    {options.map((item) => (
                      <option
                        key={item.name + "-" + item.line}
                        value={item.name}
                      >
                        {item.name} · {LL.SANDBOX_LINE()} {item.line}
                      </option>
                    ))}
                  </select>
                </div>
              )}
              {candidate && (
                <samp className={styles.signature} dir="ltr">
                  {candidate.name}(
                  {candidate.parameters
                    .map((param) => param.name + (param.optional ? "?" : ""))
                    .join(", ")}
                  )
                </samp>
              )}
              {(ambiguous || diagnostic || draft.code.length > 32768) && (
                <p className={styles.returned}>
                  {ambiguous
                    ? LL.SANDBOX_SELECT()
                    : diagnostic || LL.SANDBOX_LONG()}
                </p>
              )}
            </>
          )}
          <details>
            <summary>{LL.SANDBOX_ADVANCED()}</summary>
            {playground && (
              <>
                <CaseControls draft={draft} edit={edit} />
                <p>{LL.SANDBOX_NAMED_HINT()}</p>
                <p>{LL.SANDBOX_LOCAL_SAVE()}</p>
                <div className={styles.row}>
                  <Control
                    disabled={draft.code.length > 32768}
                    onClick={() =>
                      setNotice(
                        persist(viewer, language, draft)
                          ? LL.SANDBOX_SAVED()
                          : LL.SANDBOX_STORE_ERROR(),
                      )
                    }
                  >
                    {LL.SANDBOX_SAVE()}
                  </Control>
                  <Control
                    onClick={() => {
                      if (confirm(LL.SANDBOX_DISCARD()))
                        setNotice(
                          persist(viewer, language)
                            ? LL.SANDBOX_REMOVED()
                            : LL.SANDBOX_STORE_ERROR(),
                        );
                    }}
                  >
                    {LL.SANDBOX_REMOVE()}
                  </Control>
                  <Control onClick={() => download(language, draft)}>
                    {LL.SANDBOX_EXPORT()}
                  </Control>
                  <Control onClick={() => replace(blank)}>
                    {LL.SANDBOX_BLANK()}
                  </Control>
                </div>
                <p aria-live="polite">{notice}</p>
              </>
            )}
            <div className={styles.row}>
              <Control onClick={() => replace(initial[language])}>
                {LL.SANDBOX_RESUME()}
              </Control>
              {release.tracing && (
                <Control
                  disabled={busy}
                  aria-pressed={record}
                  onClick={() => {
                    state.clear();
                    setPin(undefined);
                    setRecord(!record);
                  }}
                >
                  {LL.SANDBOX_RECORD()}
                </Control>
              )}
            </div>
            <p>
              {LL.SANDBOX_LIMITS()} {LL.SANDBOX_PREPARE_HINT()}
            </p>
            <div className={styles.row}>
              {state.preparation?.active ? (
                <Control onClick={state.discard}>{LL.SANDBOX_STOP()}</Control>
              ) : (
                <Control disabled={busy} onClick={() => state.warm(language)}>
                  {LL.SANDBOX_PREPARE()}
                </Control>
              )}
              {state.preparation && (
                <span aria-live="polite">{state.preparation.message}</span>
              )}
            </div>
            {language === "javascript" && (
              <>
                <Control
                  disabled={busy}
                  aria-pressed={helpers}
                  onClick={() => {
                    state.clear();
                    setPin(undefined);
                    setHelpers(!helpers);
                  }}
                >
                  {LL.SANDBOX_HELPERS()}
                </Control>
                <p>{LL.SANDBOX_OLD()}</p>
              </>
            )}
            <p>{language === "python" ? LL.SANDBOX_PY() : LL.SANDBOX_JS()}</p>
            <textarea
              aria-label={LL.SANDBOX_STDIN()}
              dir="ltr"
              rows={3}
              value={current.stdin}
              maxLength={4096}
              onChange={(event) =>
                edit(changeCase(draft, { stdin: event.target.value }))
              }
            />
          </details>
          {after && (
            <details>
              <summary>{LL.SANDBOX_AFTER()}</summary>
              <code>{after}</code>
            </details>
          )}
        </section>
        <ReplayPanel
          preview={playground && !diagnostic ? plan.json : undefined}
          state={state}
          source={draft.code}
          graphics={release.graphics}
          record={record}
          view={view}
          pin={pin}
          select={select}
        />
      </div>
    </main>
  );
};
