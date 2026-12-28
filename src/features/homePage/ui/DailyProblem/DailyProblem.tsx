import { useMemo } from "react";
import sanitizeHtml from "sanitize-html";

import styles from "./DailyProblem.module.scss";

export function DailyProblem({ content }: { content: string }) {
  const clean = useMemo(
    () =>
      sanitizeHtml(content, {
        allowedTags: [
          "img",
          "p",
          "strong",
          "em",
          "ul",
          "ol",
          "li",
          "pre",
          "code",
          "sub",
          "sup",
          "br",
        ],
        allowedAttributes: { img: ["src", "alt"] },
        allowedSchemes: ["https"],
        allowProtocolRelative: false,
      }),
    [content],
  );
  return (
    <div
      className={styles.content}
      dangerouslySetInnerHTML={{ __html: clean }}
    />
  );
}
