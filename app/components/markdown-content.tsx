import Markdown, { type Components } from "react-markdown";
import remarkGfm from "remark-gfm";
import { MdxContent, mdxComponents } from "~/components/mdx-content";

const markdownComponents = mdxComponents as unknown as Components;

export function MarkdownContent({ markdown }: { markdown: string }) {
  return (
    <MdxContent>
      <Markdown components={markdownComponents} remarkPlugins={[remarkGfm]}>
        {markdown}
      </Markdown>
    </MdxContent>
  );
}
