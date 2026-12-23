import { useEffect, useState } from "react";
import { cn } from "~/lib/utils";

export function HighlightedCodeBlock({
  className,
  code,
  language,
}: {
  className?: string;
  code: string;
  language: string;
}) {
  const [html, setHtml] = useState<string>();

  useEffect(() => {
    let canceled = false;

    async function highlight() {
      try {
        const { highlightCode } = await import(
          "~/lib/syntax-highlighter.client"
        );
        const result = await highlightCode(code, language);
        if (!canceled) setHtml(result);
      } catch {
        if (!canceled) setHtml(undefined);
      }
    }

    void highlight();
    return () => {
      canceled = true;
    };
  }, [code, language]);

  if (html) {
    return (
      <div
        className={cn(
          "[&_.shiki]:border-border [&_.shiki]:overflow-x-auto [&_.shiki]:rounded-lg [&_.shiki]:border [&_.shiki]:p-4 [&_.shiki]:text-[0.8125rem] [&_.shiki]:leading-[1.7]",
          className,
        )}
        dangerouslySetInnerHTML={{ __html: html }}
      />
    );
  }

  return (
    <pre
      className={cn(
        "border-border overflow-x-auto rounded-lg border bg-[var(--shiki-background)] p-4 text-[0.8125rem] leading-[1.7]",
        className,
      )}
    >
      <code className={`language-${language}`}>{code}</code>
    </pre>
  );
}
