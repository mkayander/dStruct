import type { ProgrammingLanguage } from "#/features/codeRunner/hooks/useCodeExecution";
import { useI18nContext } from "#/shared/hooks/useI18nContext";
import { Glyph } from "#/shared/ui/studio/Controls";

import styles from "./editor.module.css";

export type EditorLanguageSelectProps = {
  language: ProgrammingLanguage | "";
  handleLanguageChange: (language: ProgrammingLanguage) => void;
};
export function EditorLanguageSelect({
  language,
  handleLanguageChange,
}: EditorLanguageSelectProps) {
  const { LL } = useI18nContext();
  return (
    <label className={styles.language}>
      <span aria-hidden="true">{language === "python" ? "Py" : "JS"}</span>
      <span aria-hidden="true">
        {language === "python" ? "Python" : "JavaScript"}
      </span>
      <Glyph name="chevron" />
      <select
        value={language}
        aria-label={LL.LANGUAGE()}
        onChange={(event) => {
          const value = event.currentTarget.value;
          if (value === "javascript" || value === "python")
            handleLanguageChange(value);
        }}
      >
        <option value="javascript">JavaScript</option>
        <option value="python">Python</option>
      </select>
    </label>
  );
}
