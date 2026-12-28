import type {
  ComponentPropsWithoutRef,
  ReactNode,
} from "react";
import { Link } from "react-router";
import type { MDXComponents } from "mdx/types";
import { CopyableCode } from "~/components/copyable-code";
import { HighlightedCodeBlock } from "~/components/highlighted-code-block";
import { MermaidDiagram } from "~/components/mermaid-diagram";
import { cn } from "~/lib/utils";

function isInternalLink(href?: string) {
  return Boolean(href?.startsWith("/") && !href.startsWith("/downloads/"));
}

function MdxLink({
  href,
  className,
  ...props
}: ComponentPropsWithoutRef<"a">) {
  const linkClassName = cn(
    "text-link wrap-break-word underline decoration-link/30 underline-offset-4 transition-colors hover:decoration-link",
    className,
  );

  if (isInternalLink(href)) {
    return (
      <Link
        to={href ?? "/"}
        viewTransition
        className={linkClassName}
        {...props}
      />
    );
  }

  return (
    <a
      href={href}
      className={linkClassName}
      rel="noreferrer"
      target={href?.startsWith("http") ? "_blank" : undefined}
      {...props}
    />
  );
}

function extractTextFromNode(node: ReactNode): string {
  if (typeof node === "string" || typeof node === "number") {
    return String(node);
  }

  if (Array.isArray(node)) {
    return node.map(extractTextFromNode).join("");
  }

  if (node && typeof node === "object" && "props" in node) {
    const props = node.props as { children?: ReactNode };
    return extractTextFromNode(props.children);
  }

  return "";
}

function getCodeBlockLanguage(node: ReactNode): string | undefined {
  if (Array.isArray(node)) {
    for (const child of node) {
      const language = getCodeBlockLanguage(child);
      if (language) return language;
    }
  }

  if (!node || typeof node !== "object" || !("props" in node)) {
    return undefined;
  }

  const props = node.props as { className?: string };
  const match = props.className?.match(/\blanguage-([^\s]+)/);

  return match?.[1];
}

export const mdxComponents: MDXComponents = {
  h1: ({ className, ...props }) => (
    <h2
      className={cn(
        "mt-8 scroll-mt-10 text-xl leading-snug font-semibold tracking-tight",
        className,
      )}
      {...props}
    />
  ),
  h2: ({ className, ...props }) => (
    <h2
      className={cn(
        "mt-8 scroll-mt-10 text-xl leading-snug font-semibold tracking-tight",
        className,
      )}
      {...props}
    />
  ),
  h3: ({ className, ...props }) => (
    <h3
      className={cn(
        "mt-4 scroll-mt-10 text-base leading-snug font-semibold",
        className,
      )}
      {...props}
    />
  ),
  a: MdxLink,
  ul: ({ className, ...props }) => (
    <ul
      className={cn(
        "marker:text-muted-foreground list-disc space-y-1.5 pl-5",
        className,
      )}
      {...props}
    />
  ),
  ol: ({ className, ...props }) => (
    <ol
      className={cn(
        "marker:text-muted-foreground list-decimal space-y-1.5 pl-6",
        className,
      )}
      {...props}
    />
  ),
  li: ({ className, ...props }) => (
    <li className={cn("pl-1", className)} {...props} />
  ),
  blockquote: ({ className, ...props }) => (
    <blockquote
      className={cn(
        "border-border text-muted-foreground flex flex-col gap-3 border-l-2 pl-5",
        className,
      )}
      {...props}
    />
  ),
  code: ({ className, children, ...props }) => {
    const isBlockCode =
      className?.includes("language-") || typeof children !== "string";

    return (
      <code
        className={cn(
          isBlockCode
            ? "font-mono"
            : "bg-muted text-foreground rounded-sm px-1.5 py-0.5 font-mono text-[0.86em]",
          className,
        )}
        {...props}
      >
        {children}
      </code>
    );
  },
  pre: ({ className, children, ...props }) => {
    const language = getCodeBlockLanguage(children);
    const code = extractTextFromNode(children);

    if (language === "mermaid") {
      return <MermaidDiagram chart={code} />;
    }

    if (language) {
      return (
        <CopyableCode code={code}>
          <HighlightedCodeBlock
            className={className}
            code={code}
            language={language}
          />
        </CopyableCode>
      );
    }

    return (
      <CopyableCode code={code}>
        <pre
          className={cn(
            "border-border overflow-x-auto rounded-lg border bg-[var(--shiki-background)] p-4 text-[0.8125rem] leading-[1.7]",
            className,
          )}
          {...props}
        >
          {children}
        </pre>
      </CopyableCode>
    );
  },
  hr: ({ className, ...props }) => (
    <hr className={cn("border-border my-6", className)} {...props} />
  ),
  img: ({ className, alt, ...props }) => (
    <img
      className={cn("border-border rounded-lg border", className)}
      alt={alt ?? ""}
      {...props}
    />
  ),
  table: ({ className, ...props }) => (
    <div className="overflow-x-auto">
      <table
        className={cn("w-full border-collapse text-sm", className)}
        {...props}
      />
    </div>
  ),
  th: ({ className, ...props }) => (
    <th
      className={cn(
        "border-border border-b px-3 py-2 text-left font-semibold",
        className,
      )}
      {...props}
    />
  ),
  td: ({ className, ...props }) => (
    <td
      className={cn("border-border border-b px-3 py-2", className)}
      {...props}
    />
  ),
};

export function MdxContent({ children }: { children: ReactNode }) {
  return (
    <div
      data-mdx-content
      className="flex flex-col gap-4 text-[0.9375rem] leading-[1.75] [&_li>:is(ul,ol)]:mt-1.5 [&>:first-child]:mt-0 [&>hr+*]:mt-0"
    >
      {children}
    </div>
  );
}
