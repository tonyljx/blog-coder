import { createCssVariablesTheme, createHighlighterCore } from "@shikijs/core";
import { createJavaScriptRegexEngine } from "@shikijs/engine-javascript";
import bash from "@shikijs/langs/bash";
import c from "@shikijs/langs/c";
import json from "@shikijs/langs/json";
import sql from "@shikijs/langs/sql";
import tsx from "@shikijs/langs/tsx";
import typescript from "@shikijs/langs/typescript";

// Token colours come from the --shiki-* variables in app.css, so one render
// follows the page through both themes.
const pageTheme = createCssVariablesTheme({ name: "page" });

const LANGUAGE_ALIASES: Record<string, string> = {
  bash: "bash",
  c: "c",
  json: "json",
  shell: "bash",
  sh: "bash",
  sql: "sql",
  ts: "typescript",
  tsx: "tsx",
  typescript: "typescript",
};

const highlighterPromise = createHighlighterCore({
  engine: createJavaScriptRegexEngine(),
  langs: [
    bash,
    c,
    json,
    sql,
    tsx,
    typescript,
  ],
  themes: [pageTheme],
});

export async function highlightCode(
  code: string,
  language: string,
): Promise<string | undefined> {
  const normalizedLanguage = LANGUAGE_ALIASES[language.toLowerCase()];
  if (!normalizedLanguage) return undefined;

  const highlighter = await highlighterPromise;
  return highlighter.codeToHtml(code.replace(/\n$/, ""), {
    lang: normalizedLanguage,
    theme: "page",
  });
}
