import type { ComponentType, SVGProps } from "react";
import { Link } from "react-router";
import {
  ExternalLink,
  underlinedLinkClassName,
} from "~/components/external-link";
import { CursorIcon } from "~/components/icons/general";
import {
  ClaudeAiIcon,
  JavaIcon,
  MarkdownIcon,
  OpenAiIcon,
  TypeScriptIcon,
  VSCodeIcon,
} from "~/components/icons/tech-stack";
import { Row, Section } from "~/components/row";
import type { HomeIcon, HomeItem, HomeSection } from "~/lib/home/home-content";
import { cn } from "~/lib/utils";

export const homeIcons: Record<
  HomeIcon,
  {
    Icon: ComponentType<SVGProps<SVGSVGElement>>;
    className: string;
    label: string;
  }
> = {
  claude: { Icon: ClaudeAiIcon, className: "size-4.5", label: "Claude" },
  openai: { Icon: OpenAiIcon, className: "size-4.5", label: "OpenAI" },
  vscode: { Icon: VSCodeIcon, className: "size-4.5", label: "VS Code" },
  cursor: { Icon: CursorIcon, className: "size-4.5", label: "Cursor" },
  typescript: {
    Icon: TypeScriptIcon,
    className: "size-4.5",
    label: "TypeScript",
  },
  java: { Icon: JavaIcon, className: "h-5 w-4.5", label: "Java" },
  markdown: { Icon: MarkdownIcon, className: "h-3 w-5", label: "Markdown" },
};

export function HomeIntro({
  headline,
  intro,
}: {
  headline: string;
  intro: string;
}) {
  // Each clause stays on one line where it fits, so Chinese text does not
  // break in the middle of a phrase.
  const clauses = headline.split(/(?<=[，。；：！？])/);
  const paragraphs = intro.split(/\n\s*\n/).filter((text) => text.trim());

  return (
    <header>
      <h1 className="text-[1.375rem] leading-snug font-semibold tracking-tight sm:text-[1.75rem]">
        {clauses.map((clause, index) => (
          <span key={index} className="inline-block">
            {clause}
          </span>
        ))}
      </h1>
      {paragraphs.map((text, index) => (
        <p
          key={index}
          className={cn(
            "leading-[1.8] whitespace-pre-line",
            index === 0 ? "mt-5" : "mt-3",
          )}
        >
          {text}
        </p>
      ))}
    </header>
  );
}

function ItemTitle({ item }: { item: HomeItem }) {
  if (!item.href) return <span className="font-medium">{item.title}</span>;
  if (item.href.startsWith("/")) {
    return (
      <Link
        to={item.href}
        viewTransition
        className={cn(underlinedLinkClassName, "font-medium")}
      >
        {item.title}
      </Link>
    );
  }
  return (
    <ExternalLink href={item.href} className="font-medium">
      {item.title}
    </ExternalLink>
  );
}

function ItemLabel({ hasIcons, item }: { hasIcons: boolean; item: HomeItem }) {
  const title = <ItemTitle item={item} />;
  if (!hasIcons) return title;

  const icon = item.icon ? homeIcons[item.icon] : null;
  return (
    <span className="flex items-center gap-2 text-[0.9375rem]">
      <span className="flex w-5 shrink-0 justify-center">
        {icon ? <icon.Icon aria-hidden="true" className={icon.className} /> : null}
      </span>
      {title}
    </span>
  );
}

export function HomeSections({ sections }: { sections: HomeSection[] }) {
  return sections.map((section, sectionIndex) => {
    const hasIcons = section.items.some((item) => item.icon);

    return (
      <Section key={sectionIndex} title={section.title}>
        <ul className="flex flex-col gap-4">
          {section.items.map((item, itemIndex) => (
            <Row
              key={itemIndex}
              label={<ItemLabel hasIcons={hasIcons} item={item} />}
            >
              <p className="text-muted-foreground">
                {item.description}
                {item.note ? (
                  <span
                    className={cn(
                      "inline-block font-mono text-[0.8125rem]",
                      item.description && "ml-3",
                    )}
                  >
                    {item.note}
                  </span>
                ) : null}
              </p>
            </Row>
          ))}
        </ul>
      </Section>
    );
  });
}
