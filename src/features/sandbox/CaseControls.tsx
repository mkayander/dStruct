import { useI18nContext } from "#/shared/hooks/useI18nContext";
import { Control } from "#/shared/ui/studio/Controls";

import { caseLimit, changeCase, type Draft } from "./drafts";
import { compare } from "./expectation";
import styles from "./sandbox.module.css";

type Props = { draft: Draft; edit: (patch: Partial<Draft>) => void };

export const CaseControls: React.FC<Props> = ({ draft, edit }) => {
  const { LL } = useI18nContext();
  const { cases, selected } = draft;
  const current = cases[selected]!;
  const issue = compare(current.expected);
  return (
    <>
      <div className={styles.row}>
        <select
          aria-label={LL.SANDBOX_CASE()}
          value={selected}
          onChange={(event) => edit({ selected: Number(event.target.value) })}
        >
          {cases.map((_, index) => (
            <option key={index} value={index}>
              {LL.SANDBOX_CASE()} {index + 1}
            </option>
          ))}
        </select>
        <Control
          disabled={cases.length >= caseLimit}
          onClick={() =>
            edit({ cases: [...cases, { ...current }], selected: cases.length })
          }
        >
          {LL.SANDBOX_DUPLICATE()}
        </Control>
        {cases.length > 1 && (
          <Control
            onClick={() => {
              if (confirm(LL.SANDBOX_REMOVE_CONFIRM()))
                edit({
                  cases: cases.filter((_, index) => index !== selected),
                  selected: Math.max(0, selected - 1),
                });
            }}
          >
            {LL.SANDBOX_REMOVE_CASE()}
          </Control>
        )}
      </div>
      <div className={styles.pair}>
        <label>
          {LL.SANDBOX_EXPECTED()}
          <input
            dir="ltr"
            spellCheck={false}
            autoComplete="off"
            maxLength={4096}
            aria-invalid={issue === "invalid"}
            value={current.expected}
            onChange={(event) =>
              edit(changeCase(draft, { expected: event.target.value }))
            }
          />
        </label>
      </div>
      <small>
        {issue === "invalid"
          ? LL.SANDBOX_BAD_EXPECTATION()
          : LL.SANDBOX_EXPECTED_HINT()}
      </small>
    </>
  );
};
