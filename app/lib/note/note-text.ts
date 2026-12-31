import type { Nodes, RootContent } from "mdast";
import remarkGfm from "remark-gfm";
import remarkParse from "remark-parse";
import { unified } from "unified";
import type { ContentItem } from "~/lib/content/content-types";

const parser = unified().use(remarkParse).use(remarkGfm);

function inlineText(node: Nodes): string {
  switch (node.type) {
    case "text":
      return node.value.replace(/\n/g, " ");
    case "inlineCode":
    case "html":
      return node.value;
    case "break":
      return "\n";
    default:
      return "children" in node ? node.children.map(inlineText).join("") : "";
  }
}

function joinBlocks(nodes: RootContent[], separator: string) {
  return nodes.map(blockText).filter(Boolean).join(separator);
}

function blockText(node: RootContent): string {
  switch (node.type) {
    case "list": {
      const first = node.start ?? 1;
      return node.children
        .map((item, index) => {
          const marker = node.ordered ? `${first + index}. ` : "· ";
          return (
            marker + joinBlocks(item.children, "\n").replace(/\n/g, "\n  ")
          );
        })
        .join("\n");
    }
    case "blockquote":
      return joinBlocks(node.children, "\n");
    case "code":
      return node.lang === "mermaid" ? "" : node.value;
    case "table":
      return node.children
        .map((row) => row.children.map(inlineText).join(" | "))
        .join("\n");
    case "definition":
    case "footnoteDefinition":
      return "";
    default:
      return inlineText(node).trim();
  }
}

/** Markdown as it should read in an app that shows plain text only. */
export function markdownToPlainText(markdown: string) {
  return joinBlocks(parser.parse(markdown).children, "\n\n");
}

/** Hashtags end at the first space, so a label such as "AI 工具" loses its own. */
function hashtags(tags: ContentItem["tags"]) {
  return tags.map((tag) => `#${tag.label.replace(/\s+/g, "")}`).join(" ");
}

export type NoteText = {
  id: "title" | "caption" | "body";
  label: string;
  value: string;
  /** Longest text Xiaohongshu accepts in the matching field. */
  limit: number;
};

const TITLE_LIMIT = 20;
const BODY_LIMIT = 1000;

/** The texts that go next to the pictures when posting. */
export function getNoteTexts(
  item: Pick<ContentItem, "bodyMarkdown" | "summary" | "tags" | "title">,
): NoteText[] {
  const body = markdownToPlainText(item.bodyMarkdown);
  const withTags = (text: string) =>
    [text, hashtags(item.tags)].filter(Boolean).join("\n\n");
  const texts: NoteText[] = [
    { id: "title", label: "标题", value: item.title, limit: TITLE_LIMIT },
    {
      id: "caption",
      label: "配文（摘要 + 标签）",
      value: item.summary ? withTags(item.summary) : "",
      limit: BODY_LIMIT,
    },
    {
      id: "body",
      label: "全文（纯文字 + 标签）",
      value: withTags(body),
      limit: BODY_LIMIT,
    },
  ];
  return texts.filter((text) => text.value);
}

export function countCharacters(text: string) {
  return Array.from(text).length;
}
